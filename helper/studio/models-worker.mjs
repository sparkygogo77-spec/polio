import { parentPort, workerData } from "node:worker_threads";
import { listProjects } from "../server/projects.ts";
parentPort.postMessage(listProjects(workerData, null));
