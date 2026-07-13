// File mono-document. Une sauvegarde automatique en attente peut être remplacée
// par la saisie la plus récente ; une sauvegarde manuelle n'est jamais remplacée
// par un timer. Une seule mutation réseau s'exécute à la fois.
export function createLatestSaveQueue(worker, onState = () => {}) {
  let running = false;
  let pending = null;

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
  };

  return {
    enqueue(payload, { priority = "auto" } = {}) {
      return new Promise((resolve, reject) => {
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
  };
}
