import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveMarks, serveSelections } from "@earendil-works/pi-roam/v1/server";
import { Avatar, ChosenSessions } from "./contract.ts";

export default defineFacet((host) => {
	serveMarks(host, [Avatar]);
	serveSelections(host, [ChosenSessions]);
});
