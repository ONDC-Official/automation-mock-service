import { SessionData } from "../../../../session-types";
import { applyCodChargeToQuote } from "../../api-objects/cod";
import { on_init_generator } from "../on_init/generator";

export async function on_init_cod_generator(
	existingPayload: any,
	sessionData: SessionData
) {
	existingPayload = await on_init_generator(existingPayload, sessionData);
	const order = existingPayload.message.order;
	const fulfillmentId =
		order.fulfillments?.find((f: any) => f.type === "Delivery")?.id ??
		order.fulfillments?.[0]?.id ??
		"F1";
	// SNP adds the actual COD fee to the final quote as a "cod" breakup line.
	order.quote = applyCodChargeToQuote(
		order.quote,
		fulfillmentId,
		sessionData.provider?.id
	);
	order.payment = {
		...order.payment,
		type: "ON-FULFILLMENT",
		collected_by: "BPP",
		status: "NOT-PAID",
	};
	return existingPayload;
}
