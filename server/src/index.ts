import { createApplicationServer } from "./httpServer.js";

const port = Number(process.env.PORT) || 3000;
const { httpServer } = createApplicationServer({
  allowedOrigins: (process.env.FRONTEND_ORIGIN ?? "http://localhost:5173")
    .split(",").map((origin) => origin.trim()).filter(Boolean),
  // Fail closed until Son/Hira's real session and membership adapters are connected.
  // REST health checks remain available; there is no development auth bypass.
  access: {
    getUserId: async () => null,
    isProjectMember: async () => false,
  },
});
httpServer.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
