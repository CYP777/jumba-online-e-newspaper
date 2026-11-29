import "dotenv/config";
import app from "./app";
import connectDatabase from "./config/database";

const PORT = Number(process.env.PORT) || 3000;

const startServer = async (): Promise<void> => {
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
};

startServer();