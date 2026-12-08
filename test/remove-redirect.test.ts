import {describe, expect, it, vi} from "vitest";
import remove from "../src/controllers/remove";
import view from "../src/controllers/view";

vi.mock("../src/lib/Adminizer", () => ({Adminizer: {log: {error: vi.fn(), debug: vi.fn(), warn: vi.fn()}}}));

/**
 * Removing a record returns to the list of its model: with `referTo` to the page
 * the user came from, without it to the bare list. A disabled action redirects to
 * the list too, with the route prefix once.
 */
describe("redirects of model actions", () => {
    const makeReq = (modelConfig: Record<string, unknown>, query: Record<string, unknown> = {}) => {
        const record = {id: 5, name: "Group 5"};
        const model = {
            findOne: vi.fn(async () => record),
            destroy: vi.fn(async () => [record]),
        };
        return {
            params: {modelResourceName: "Group", id: "5"},
            query,
            originalUrl: "/admin/model/Group/remove/5",
            i18n: {__: (s: string) => s},
            flash: {setFlashMessage: vi.fn()},
            Inertia: {redirect: vi.fn()},
            accepts: () => false,
            user: {id: 1, isAdministrator: true},
            adminizer: {
                config: {routePrefix: "/admin", models: {Group: {model: "group", fields: {}, ...modelConfig}}},
                modelHandler: {getResource: () => model},
            },
        } as any;
    };
    const makeRes = () => ({redirect: vi.fn(), status: vi.fn().mockReturnThis(), send: vi.fn()}) as any;

    it("returns to the bare list when no referTo is given", async () => {
        const req = makeReq({});
        await remove(req, makeRes());
        expect(req.Inertia.redirect).toHaveBeenCalledWith("/admin/model/Group");
    });

    it("returns to the page given by referTo", async () => {
        const req = makeReq({}, {referTo: encodeURIComponent("?page=2")});
        await remove(req, makeRes());
        expect(req.Inertia.redirect).toHaveBeenCalledWith("/admin/model/Group?page=2");
    });

    it("redirects a disabled remove or view to the list with one route prefix", async () => {
        const res = makeRes();
        await remove(makeReq({remove: false}), res);
        expect(res.redirect).toHaveBeenCalledWith("/admin/model/Group");

        const viewRes = makeRes();
        await view(makeReq({view: false}), viewRes);
        expect(viewRes.redirect).toHaveBeenCalledWith("/admin/model/Group");
    });
});
