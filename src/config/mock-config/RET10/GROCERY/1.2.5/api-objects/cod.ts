import { RET10GROCERY125Catalog } from "../on_search/catalog";

export type CodPolicy = {
	min_order_value: number;
	max_order_value: number;
	flat_fee: number;
	fee_percent: number;
};

const COD_TITLE_TYPE = "cod";

function getProvider(providerId?: string) {
	const providers = RET10GROCERY125Catalog.catalog["bpp/providers"] as any[];
	return providers.find((p) => p.id === providerId) ?? providers[0];
}

/** Reads the provider-level `cod_policy` tag published in /on_search. */
export function getCodPolicy(providerId?: string): CodPolicy | undefined {
	const tag = (getProvider(providerId)?.tags ?? []).find(
		(t: any) => t.code === "cod_policy"
	);
	if (!tag) return undefined;
	const read = (code: string) =>
		parseFloat(tag.list.find((l: any) => l.code === code)?.value ?? "0");
	return {
		min_order_value: read("min_order_value"),
		max_order_value: read("max_order_value"),
		flat_fee: read("flat_fee"),
		fee_percent: read("fee_percent"),
	};
}

/**
 * COD is allowed only when every item is `@ondc/org/available_on_cod` and the
 * order value (before the COD fee) is within the inclusive policy limits.
 */
export function isCodEligible(
	itemIds: string[],
	orderValue: number,
	providerId?: string
): boolean {
	const policy = getCodPolicy(providerId);
	if (!policy) return false;
	const catalogItems = (getProvider(providerId)?.items ?? []) as any[];
	const allItemsOnCod = itemIds.every(
		(id) =>
			catalogItems.find((i) => i.id === id)?.["@ondc/org/available_on_cod"] ===
			true
	);
	return (
		allItemsOnCod &&
		orderValue >= policy.min_order_value &&
		orderValue <= policy.max_order_value
	);
}

/** fee = max(flat_fee, fee_percent% of the order value before the COD fee). */
export function computeCodFee(orderValue: number, providerId?: string): number {
	const policy = getCodPolicy(providerId);
	if (!policy) return 0;
	const percentFee = (orderValue * policy.fee_percent) / 100;
	return Math.round(Math.max(policy.flat_fee, percentFee) * 100) / 100;
}

export function codFeeTag(amount: number) {
	return {
		code: "cod_fee",
		list: [
			{ code: "currency", value: "INR" },
			{ code: "amount", value: amount.toFixed(2) },
		],
	};
}

export function codCollectionTag(amount: string | number) {
	const value =
		typeof amount === "number" ? amount.toFixed(2) : parseFloat(amount).toFixed(2);
	return {
		code: "cod_collection",
		list: [{ code: "amount", value }],
	};
}

/** cod_collection amount saved from /confirm, falling back to the quote total. */
export function getCodCollectionAmount(sessionData: {
	cod_collection?: any;
	quote?: any;
}): string {
	return (
		sessionData.cod_collection?.list?.find((l: any) => l.code === "amount")
			?.value ??
		sessionData.quote?.price?.value ??
		"0"
	);
}

/** Replaces (or adds) a tag in an order-level tags array by code. */
export function upsertTag(tags: any[] | undefined, tag: { code: string }) {
	const list = (tags ?? []).filter((t: any) => t.code !== tag.code);
	list.push(tag);
	return list;
}

/**
 * Adds the "cod" breakup line to the quote and adds the fee to the total.
 * Any earlier cod line is dropped first, so it is safe to call more than once.
 */
export function applyCodChargeToQuote(
	quote: any,
	fulfillmentId: string,
	providerId?: string
) {
	const allLines = (quote.breakup ?? []) as any[];
	const previousCod = allLines
		.filter((b) => b["@ondc/org/title_type"] === COD_TITLE_TYPE)
		.reduce((sum, b) => sum + parseFloat(b.price?.value ?? "0"), 0);
	const breakup = allLines.filter(
		(b) => b["@ondc/org/title_type"] !== COD_TITLE_TYPE
	);
	const valueBeforeCod = parseFloat(quote.price?.value ?? "0") - previousCod;
	const fee = computeCodFee(valueBeforeCod, providerId);
	breakup.push({
		"@ondc/org/item_id": fulfillmentId,
		title: "Cash on Delivery Charges",
		"@ondc/org/title_type": COD_TITLE_TYPE,
		price: { currency: "INR", value: fee.toFixed(2) },
	});
	return {
		...quote,
		breakup,
		price: {
			currency: quote.price?.currency ?? "INR",
			value: (valueBeforeCod + fee).toFixed(2),
		},
	};
}
