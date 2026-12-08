import {describe, expect, it, vi} from "vitest";
import {ControllerHelper} from "../src/helpers/controllerHelper";
import add from "../src/controllers/add";
import edit from "../src/controllers/edit";
import view from "../src/controllers/view";
import remove from "../src/controllers/remove";

vi.mock("../src/lib/Adminizer", () => ({Adminizer: {log: {error: vi.fn(), debug: vi.fn(), warn: vi.fn()}}}));

/** A model the config does not have answers 404, not an exception turned into 500. */
describe("unknown model", () => {
    const makeReq = (name: string) => ({
        params: {modelResourceName: name, id: "1"},
        query: {},
        method: "GET",
        originalUrl: `/admin/model/${name}/edit/1`,
        adminizer: {
            config: {routePrefix: "/admin", models: {Group: {model: "group"}}},
            modelHandler: {getResource: () => ({})},
        },
    }) as any;
    const makeRes = () => ({status: vi.fn().mockReturnThis(), send: vi.fn(), json: vi.fn(), redirect: vi.fn()}) as any;

    it("resolves to a resource without a model", () => {
        expect(ControllerHelper.findModelResource(makeReq("Missing"))).toEqual({
            name: "Missing", uri: "/admin/model/Missing", model: null, config: null,
        });
        expect(ControllerHelper.findModelResource(makeReq("group")).name).toBe("Group");
    });

    it("answers 404 in the record actions", async () => {
        for (const action of [add, edit, view, remove]) {
            const res = makeRes();
            await action(makeReq("Missing"), res);
            expect(res.status).toHaveBeenCalledWith(404);
        }
    });
});
