// The process of the plugin. It runs in Node.js and has access to everything on
// the computer.
import { connect } from "@bakingcore/sdk";

const baking = await connect();

let message = (await baking.storage.get<string>("message")) ?? "Good luck!";

baking.handle("author.my-plugin@1/setMessage", async (next: string) => {
  message = next;
  await baking.storage.set("message", message);
  await baking.publish("author.my-plugin@1/message", message);
});

baking.game.onEvent((event) => {
  if (event.type === "goalScored") {
    baking.log.info(`Goal of ${event.data.scorer?.name ?? "someone"}`);
  }
});

await baking.publish("author.my-plugin@1/message", message);
await baking.ready();
