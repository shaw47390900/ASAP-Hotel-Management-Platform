import {
  advisoryTargetBar,
  evaluateCompSetIndex,
  evaluateUnderPriceAlert,
  type CompBar,
} from "@ahm/domain";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    ownBar?: number;
    comps?: CompBar[];
    preferPricingPower?: boolean;
    underIndexThreshold?: number;
  };

  if (typeof body.ownBar !== "number" || !Array.isArray(body.comps)) {
    return NextResponse.json(
      { error: "ownBar and comps are required", code: "INVALID_INPUT" },
      { status: 400 },
    );
  }

  try {
    const { referenceBar, index } = evaluateCompSetIndex({
      ownBar: body.ownBar,
      comps: body.comps,
      preferPricingPower: body.preferPricingPower ?? true,
    });
    const severity = evaluateUnderPriceAlert(index, {
      underIndexThreshold: body.underIndexThreshold ?? 0.8,
    });
    return NextResponse.json({
      referenceBar,
      index,
      severity,
      advisoryTarget: advisoryTargetBar(referenceBar, 0.2),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Pricing evaluation failed";
    return NextResponse.json(
      { error: message, code: "PRICING_EVAL_FAILED" },
      { status: 400 },
    );
  }
}
