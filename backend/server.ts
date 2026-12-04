import app from "./app";
import { env } from "./src/config/env";

app.listen(env.PORT, () => {
  console.log(
    `Server running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`,
  );
});
