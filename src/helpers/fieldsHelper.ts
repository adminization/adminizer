import { ActionType, AssociationOptionsField, BaseFieldConfig, FieldsTypes, ModelConfig } from "../interfaces/adminpanelConfig";
import { CriteriaWhere } from "../interfaces/queryCriteria";
import { ModelResource } from "../interfaces/types";
import { AbstractModel, Attribute, ModelAnyInstance } from "../lib/model/AbstractModel";
import { DataAccessor } from "../lib/DataAccessor";
import { RecordAccessCache } from "../lib/access-graph/RecordAccessCache";
import { Adminizer } from "../lib/Adminizer";
export type Field = {
	config: BaseFieldConfig & {
		/** Options of an association field, see `FieldsHelper.loadAssociations` */
		records?: Record<string, any>[]
		/** The related model has more records than `records` hold: the form searches the rest */
		recordsTruncated?: boolean
		file?: string
		key?: string
		required?: boolean
		type?: FieldsTypes
		groupsAccessRights?: string[]
	}
	/** For render associalitons fields */
	populated: {
		[key: string]: Field
	} | undefined
	model: Attribute
	modelConfig: ModelConfig
}

export type Fields = {
	[key: string]: Field;
};

/** Fields without the ones hidden with `visible: false`: those never leave the server. */
export function getVisibleFields(fields: Fields): Fields {
	return Object.entries(fields).reduce<Fields>((result, [key, field]) => {
		const config = field?.config as BaseFieldConfig | undefined;
		if (config?.visible === false) {
			return result;
		}

		result[key] = field;
		return result;
	}, {});
}

/**
 * Whether a list can be ordered by the field: not by `json` (PostgreSQL has no
 * ordering operator for it) and not by a collection, which has no column.
 */
export function isOrderableField(field: Field | undefined): boolean {
	const type = field?.model?.type;
	return type !== 'json' && type !== 'association-many';
}

/**
 * How many options of an association field a form gets with the page. A larger related
 * table is not loaded whole: the field finds the rest by a search request
 * (`FieldsHelper.findAssociationOptions`).
 */
export const ASSOCIATION_OPTIONS_LIMIT = 100;

/**
 * The field that names a related record: `titleField` of the related model, else
 * `title`, else `name`, else the identifier. `has` tells whether the record (or the
 * model) has a field.
 */
export function associationDisplayField(
	modelConfig: ModelConfig | undefined,
	has: (key: string) => boolean,
	identifierField: string
): string {
	if (modelConfig?.titleField) return modelConfig.titleField;
	if (has('title')) return 'title';
	if (has('name')) return 'name';
	return identifierField;
}

/**
 * The name of a related record in a list or an export, by the fields of that record
 * (not of the row that refers to it); a record without the name gives its identifier,
 * a plain identifier is given as is.
 */
export function associationLabel(field: Field, item: unknown): unknown {
	if (item === null || typeof item !== 'object') return item;
	const record = item as Record<string, unknown>;
	const identifierField = field.config?.identifierField ?? 'id';
	const label = record[associationDisplayField(field.modelConfig, (key) => typeof record[key] !== 'undefined', identifierField)];
	return label === null || label === undefined || label === '' ? record[identifierField] : label;
}

/** Identifiers in the value of an association field: populated records, plain identifiers or a comma list. */
export function associationIds(value: unknown, identifierField: string): unknown[] {
	if (value === null || value === undefined) return [];
	const items = Array.isArray(value)
		? value
		: typeof value === 'string' ? value.split(',') : [value];
	return items
		.map((item) => item !== null && typeof item === 'object' ? (item as Record<string, unknown>)[identifierField] : item)
		.filter((id) => id !== null && id !== undefined && id !== '');
}

type AssociationTarget = {
	Model: AbstractModel<any>;
	dataAccessor: DataAccessor;
	identifierField: string;
	displayField: string;
	/** `options.where` of the field: the options are narrowed by it */
	where?: CriteriaWhere;
};

export class FieldsHelper {
	private static associationTarget(
		req: ReqType,
		field: Field,
		recordAccessCache: RecordAccessCache
	): AssociationTarget | undefined {
		const modelName = field.model.model || field.model.collection;
		if (!modelName) {
			Adminizer.log.error('No model found for field: ', field);
			return undefined;
		}

		const resolvedModelName = req.adminizer.modelHandler.resolveAssociationResource(modelName, field.model.resourceName);
		const Model = resolvedModelName ? req.adminizer.modelHandler.getResource(resolvedModelName) : undefined;
		if (!Model || !resolvedModelName) {
			return undefined;
		}

		const modelResource: ModelResource = {
			name: resolvedModelName,
			config: req.adminizer.config.models[resolvedModelName] as ModelConfig,
			model: Model,
			uri: `${req.adminizer.config.routePrefix}/model/${resolvedModelName}`
		};
		const identifierField = field.config.identifierField ?? Model.primaryKey ?? 'id';
		const where = (field.config.options as AssociationOptionsField | undefined)?.where;
		return {
			Model,
			dataAccessor: new DataAccessor(req.adminizer, req.user, modelResource, "view", recordAccessCache),
			identifierField,
			displayField: associationDisplayField(field.modelConfig, (key) => key in (Model.attributes ?? {}), identifierField),
			where: where && Object.keys(where).length > 0 ? where : undefined,
		};
	}

	/**
	 * Load the options of every association field into `fields[key].config.records`:
	 * the first `ASSOCIATION_OPTIONS_LIMIT` records of the related model by its display
	 * field and the records selected in `values`. A view gets the selected records only.
	 * `recordsTruncated` marks a field whose related model has more: the form searches it.
	 *
	 * @param values the record shown by the form, or the values submitted to it
	 */
	public static async loadAssociations(
		req: ReqType,
		fields: Fields,
		action?: ActionType,
		recordAccessCache: RecordAccessCache = new RecordAccessCache(),
		values?: Record<string, unknown>
	): Promise<Fields> {
		// `getFieldsConfig()` returns undefined when the user has no rights on the model at all
		if (!fields) {
			return {};
		}

		const loadAssoc = async (key: string) => {
			const fieldConfigConfig = fields[key].config;
			if (fieldConfigConfig.type !== 'association' && fieldConfigConfig.type !== 'association-many') {
				return;
			}
			fieldConfigConfig.records = [];
			fieldConfigConfig.recordsTruncated = false;

			// One cache for every dropdown of the page: the record-access lookups are identical
			const target = FieldsHelper.associationTarget(req, fields[key], recordAccessCache);
			if (!target) {
				return;
			}
			const {Model, dataAccessor, identifierField, displayField} = target;

			let list: ModelAnyInstance[] = [];
			try {
				if (action !== 'view') {
					list = await Model.find({
						...(target.where ? {where: target.where} : {}),
						sort: `${displayField} ASC`,
						limit: ASSOCIATION_OPTIONS_LIMIT + 1,
					}, dataAccessor) as ModelAnyInstance[];
					fieldConfigConfig.recordsTruncated = list.length > ASSOCIATION_OPTIONS_LIMIT;
					list = list.slice(0, ASSOCIATION_OPTIONS_LIMIT);
				}

				const loaded = new Set(list.map((record) => String(record[identifierField])));
				const missing = associationIds(values?.[key], identifierField).filter((id) => !loaded.has(String(id)));
				if (missing.length) {
					list.push(...await Model.find({where: {[identifierField]: {in: missing}}}, dataAccessor) as ModelAnyInstance[]);
				}
			} catch (e) {
				Adminizer.log.error(e)
				throw new Error("FieldsHelper > loadAssociations error");
			}

			fieldConfigConfig.records = list;
		};

		for (const key of Object.keys(fields)) {
			try {
				await loadAssoc(key);
			} catch (e) {
				Adminizer.log.error(e);
				return e;
			}
		}

		return fields
	}

	/**
	 * Options of an association field found by its display field: the search of a form
	 * whose field got only the first `ASSOCIATION_OPTIONS_LIMIT` records with the page.
	 */
	public static async findAssociationOptions(
		req: ReqType,
		field: Field,
		search: string,
		recordAccessCache: RecordAccessCache = new RecordAccessCache()
	): Promise<ModelAnyInstance[]> {
		const target = FieldsHelper.associationTarget(req, field, recordAccessCache);
		if (!target) {
			return [];
		}
		const {Model, dataAccessor, identifierField, displayField} = target;

		let searchWhere: CriteriaWhere | undefined;
		if (search && displayField === identifierField) {
			// A related model named by its identifier is searched by an exact identifier
			const isNumber = Model.attributes?.[identifierField]?.type === 'number';
			if (isNumber && !/^\d+$/.test(search)) return [];
			searchWhere = {[identifierField]: isNumber ? Number(search) : search};
		} else if (search) {
			searchWhere = {[displayField]: {contains: search}};
		}

		const conditions = [target.where, searchWhere].filter((condition): condition is CriteriaWhere => !!condition);
		const where = conditions.length > 1 ? {and: conditions} : conditions[0] ?? {};
		return await Model.find({where, sort: `${displayField} ASC`, limit: ASSOCIATION_OPTIONS_LIMIT}, dataAccessor) as ModelAnyInstance[];
	}
}


