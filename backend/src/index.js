import app from "./app.js";
import { config } from "./config.js";

app.listen(config.port, "0.0.0.0", () => console.log(`SkillLink API listening on :${config.port}`));
