// auto-ship.mjs
// npm run ship  →  reads commit-queue.json, fires each commit at its scheduled
// time, then exits when the queue is empty.  No Task Scheduler needed.
// Leave a terminal running or start it with `npm run ship` and minimize.

import { readFileSync, writeFileSync } from "fs";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import path from "path";

const __dir      = path.dirname(fileURLToPath(import.meta.url));
const root       = path.resolve(__dir, "..");
const queueFile  = path.join(__dir, "commit-queue.json");

function fireTimeForCommit(commit) {
  return new Date(commit.fireAt).getTime();
}

function shipCommit(commit) {
  process.chdir(root);
  for (const f of commit.files) {
    execSync(`git add "${f}"`, { stdio: "inherit" });
  }
  const coAuthor = "Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>";
  const msg = `${commit.subject}\n\n${commit.body}\n\n${coAuthor}`;
  execSync(`git commit -m ${JSON.stringify(msg)}`, { stdio: "inherit" });
  execSync("git push origin master", { stdio: "inherit" });

  const queue = JSON.parse(readFileSync(queueFile, "utf8"));
  queue.find(c => c.id === commit.id).shipped = true;
  writeFileSync(queueFile, JSON.stringify(queue, null, 2), "utf8");
  console.log(`\n✓ Commit ${commit.id} shipped: ${commit.subject}\n`);
}

function scheduleAll() {
  const queue = JSON.parse(readFileSync(queueFile, "utf8"));
  const pending = queue.filter(c => !c.shipped);

  if (pending.length === 0) {
    console.log("All commits shipped. Queue is empty.");
    return;
  }

  const now = Date.now();
  let anyFuture = false;

  for (const commit of pending) {
    const fireAt = fireTimeForCommit(commit);
    const delay  = fireAt - now;

    const fireStr = new Date(fireAt).toLocaleString();

    if (delay <= 0) {
      console.log(`Commit ${commit.id} is overdue — shipping now`);
      shipCommit(commit);
    } else {
      anyFuture = true;
      console.log(`Commit ${commit.id} scheduled for ${fireStr} (in ${Math.round(delay / 60_000)} min)`);
      setTimeout(() => {
        console.log(`\n[${new Date().toLocaleString()}] Firing commit ${commit.id}...`);
        shipCommit(commit);
      }, delay);
    }
  }

  if (anyFuture) {
    console.log("\nKeep this terminal open — commits will fire automatically.");
    console.log("Ctrl+C to cancel at any time.\n");
  }
}

scheduleAll();
