// File mono-document. Une sauvegarde automatique en attente peut être remplacée
// par la saisie la plus récente ; une sauvegarde manuelle n'est jamais remplacée
// par un timer. Une seule mutation réseau s'exécute à la fois.
export function createLatestSaveQueue(worker, onState = () => {}) {
  let running = false;
  let pending = null;
  // Sections exclusives en cours (émission d'une facture) : tant qu'il y en a
  // une, aucun enregistrement automatique ne part.
  let holds = 0;
  let idleWaiters = [];

  const emit = () => onState({ running, pending: Boolean(pending) });

  const drain = async () => {
    if (running) return;
    running = true;
    emit();
    while (pending) {
      const job = pending;
      pending = null;
      emit();
      try {
        job.resolve({ superseded: false, value: await worker(job.payload) });
      } catch (error) {
        job.reject(error);
      }
    }
    running = false;
    emit();
    const waiters = idleWaiters;
    idleWaiters = [];
    for (const wake of waiters) wake();
  };

  // Résolue quand plus rien ne s'exécute ni n'attend dans la file.
  const whenIdle = () => (running || pending
    ? new Promise((resolve) => { idleWaiters.push(resolve); })
    : Promise.resolve());

  return {
    enqueue(payload, { priority = "auto" } = {}) {
      return new Promise((resolve, reject) => {
        // Pendant une section exclusive, la saisie n'est pas perdue : la
        // section enregistre elle-même l'état courant avant d'agir.
        if (holds > 0 && priority === "auto") {
          resolve({ superseded: true, value: null });
          return;
        }
        if (pending) {
          if (pending.priority === "manual" && priority === "auto") {
            resolve({ superseded: true, value: null });
            return;
          }
          pending.resolve({ superseded: true, value: null });
        }
        pending = { payload, priority, resolve, reject };
        emit();
        void drain();
      });
    },
    isBusy() { return running || Boolean(pending); },
    whenIdle,
    // Exécute `task` seule : attend la fin des enregistrements déjà partis,
    // puis tient les enregistrements automatiques à l'écart jusqu'au bout.
    // Sans cela, un enregistrement automatique lancé pendant l'émission d'une
    // facture arrivait sur un document verrouillé et affichait une erreur
    // alors que rien n'était perdu (audit de décembre 2026, FE-04).
    async exclusive(task) {
      holds += 1;
      try {
        await whenIdle();
        return await task();
      } finally {
        holds -= 1;
      }
    },
  };
}
