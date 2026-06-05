import bcrypt from "bcryptjs";
import type { FastifyPluginAsync } from "fastify";

type LoginBody = { email: string; password: string };
type RegisterBody = { email: string; password: string; name: string; initials: string; company?: string };

const loginSchema = {
  type: "object",
  required: ["email", "password"],
  additionalProperties: false,
  properties: {
    email: { type: "string", minLength: 1 },
    password: { type: "string", minLength: 1 },
  },
};

const registerSchema = {
  type: "object",
  required: ["email", "password", "name", "initials"],
  additionalProperties: false,
  properties: {
    email: { type: "string", format: "email" },
    password: { type: "string", minLength: 6 },
    name: { type: "string", minLength: 1 },
    initials: { type: "string", minLength: 1, maxLength: 4 },
    company: { type: "string" },
  },
};

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Body: LoginBody }>("/login", { schema: { body: loginSchema } }, async (request, reply) => {
    const { email, password } = request.body;

    const user = await app.prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.code(401).send({ error: "Email ou mot de passe incorrect." });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.code(401).send({ error: "Email ou mot de passe incorrect." });
    }

    const token = app.jwt.sign({ userId: user.id });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        initials: user.initials,
        company: user.company,
      },
    };
  });

  app.post<{ Body: RegisterBody }>("/register", { schema: { body: registerSchema } }, async (request, reply) => {
    const { email, password, name, initials, company } = request.body;

    const existing = await app.prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.code(409).send({ error: "Cet email est déjà utilisé." });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await app.prisma.user.create({
      data: { email, passwordHash, name, initials, company },
    });

    const token = app.jwt.sign({ userId: user.id });

    return reply.code(201).send({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        initials: user.initials,
        company: user.company,
      },
    });
  });

  app.get("/me", { preHandler: [app.authenticate] }, async (request) => {
    const user = await app.prisma.user.findUnique({
      where: { id: request.user.userId },
    });

    if (!user) {
      throw { statusCode: 401, message: "User not found" };
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      initials: user.initials,
      company: user.company,
    };
  });
};
