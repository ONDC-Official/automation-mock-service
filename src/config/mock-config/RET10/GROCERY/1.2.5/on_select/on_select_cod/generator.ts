import { SessionData } from "../../../../session-types";
import {
	codFeeTag,
	computeCodFee,
	isCodEligible,
	upsertTag,
} from "../../api-objects/cod";
import { on_select_generator, SelectedItems } from "../on_select/generator";

/**
 * Same as /on_select, plus a preview of the COD surcharge in the order-level
 * `cod_fee` tag (kept outside the quote). The tag is sent only when the whole
 * cart is COD eligible: every item available on COD and the order value within
 * the provider's cod_policy limits.
 */
export async function on_select_cod_generator(
	existingPayload: any,
	sessionData: SessionData
) {
	existingPayload = await on_select_generator(existingPayload, sessionData);
	const order = existingPayload.message.order;
	const providerId = sessionData.provider?.id;
	const itemIds = (sessionData.selected_items as SelectedItems).map((i) => i.id);
	const orderValue = parseFloat(order.quote?.price?.value ?? "0");

	if (isCodEligible(itemIds, orderValue, providerId)) {
		order.tags = upsertTag(
			order.tags,
			codFeeTag(computeCodFee(orderValue, providerId))
		);
	} else {
		order.tags = (order.tags ?? []).filter((t: any) => t.code !== "cod_fee");
		if (order.tags.length === 0) delete order.tags;
	}
	return existingPayload;
}
