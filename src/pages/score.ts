// A page for OBS. Its address may be seen on a stream, so it can only read.
import { connect } from "@bakingcore/sdk";

const baking = await connect();
const element = (id: string) => document.getElementById(id)!;

baking.game.onState(
  ({ match }) => {
    element("score").hidden = !match;
    for (const team of match?.teams ?? []) {
      const score = element(team.number === 0 ? "blue" : "orange");
      score.textContent = String(team.score);
      score.style.color = team.primaryColor;
    }
  },
  { maxRate: 10 },
);

baking.watch<string>("author.my-plugin@1/message", (message) => {
  element("message").textContent = message;
});
