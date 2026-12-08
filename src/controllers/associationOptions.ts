import {ControllerHelper} from "../helpers/controllerHelper";
import {DataAccessor} from "../lib/DataAccessor";
import {FieldsHelper} from "../helpers/fieldsHelper";
import {associationOption} from "../helpers/inertiaAddHelper";
import {Adminizer} from "../lib/Adminizer";

/**
 * GET {routePrefix}/model/:modelResourceName/association-options/(add|edit)/:field?search=
 *
 * Options of an association field of the add or edit form found by a search: a form
 * gets only the first `ASSOCIATION_OPTIONS_LIMIT` records of a large related model
 * with the page. The route checks the right to create or to update the model; the
 * field is taken from the fields of that form, so a field the user does not see,
 * or the related model the user may not read, answers 404.
 */
export function associationOptions(action: "add" | "edit") {
    return async function (req: ReqType, res: ResType) {
        const modelResource = ControllerHelper.findModelResource(req);
        if (!modelResource.model) {
            return res.status(404).json({error: "Not Found"});
        }

        const dataAccessor = new DataAccessor(req.adminizer, req.user, modelResource, action);
        const field = dataAccessor.getFieldsConfig()?.[req.params.field];
        const type = field?.config?.type;
        if (!field || field.config.visible === false || (type !== "association" && type !== "association-many")) {
            return res.status(404).json({error: "Not Found"});
        }

        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        try {
            const records = await FieldsHelper.findAssociationOptions(req, field, search, dataAccessor.recordAccessCache);
            return res.json({options: records.map((record) => associationOption(field, record))});
        } catch (e) {
            Adminizer.log.error("associationOptions >", e);
            return res.status(500).json({error: "Internal Server Error"});
        }
    };
}
