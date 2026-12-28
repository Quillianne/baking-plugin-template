// A page shown in the app.
import { connect } from "@bakingcore/sdk";

const baking = await connect();
const input = document.getElementById("message") as HTMLInputElement;

baking.watch<string>("author.my-plugin@1/message", (message) => {
  // Not while the user is typing.
  if (document.activeElement !== input) {
    input.value = message;
  }
});
input.addEventListener("input", () => {
  void baking.call("author.my-plugin@1/setMessage", input.value);
});
