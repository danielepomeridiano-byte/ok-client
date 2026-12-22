import { NextRequest, NextResponse } from "next/server";
import { executeDataQuery, reviewData, submitReview, userFromSession } from "@/lib/onlineBackend";
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (body.rpc === "get_client_review_data") return NextResponse.json({ data: await reviewData(body.args?.p_public_token ?? "", body.args?.p_post_id ?? null), error: null });
    if (body.rpc === "submit_post_review") return NextResponse.json({ data: await submitReview(body.args?.p_public_token ?? "", body.args?.p_post_id ?? "", body.args?.p_status ?? "", body.args?.p_feedback), error: null });
    const user = await userFromSession(request.cookies.get("okclient_session")?.value);
    if (!user) return NextResponse.json({ data: null, error: { message: "Non autenticato" } }, { status: 401 });
    const data = await executeDataQuery(body.table, body.spec, user);
    return NextResponse.json({ data, error: null });
  } catch (e) { return NextResponse.json({ data: null, error: { message: e instanceof Error ? e.message : "Errore dati" } }, { status: 400 }); }
}
