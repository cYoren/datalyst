import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { nativeSessionSchema } from "@/lib/api-schemas";
import { invalidInputResponse, parseJsonBody } from "@/lib/api-validation";

export async function POST(request: NextRequest) {
    const parsed = await parseJsonBody(request, nativeSessionSchema);
    if (!parsed.success) return invalidInputResponse(parsed.error);
    const { accessToken, refreshToken } = parsed.data;

    try {
        const supabase = await createClient();
        // The token is verified with the provider before it becomes a session: a string
        // that Supabase does not recognise is not a credential, whatever shape it has.
        const { data: verified, error: verifyError } = await supabase.auth.getUser(accessToken);
        if (verifyError || !verified.user) {
            return NextResponse.json({ error: "Invalid Supabase session" }, { status: 401 });
        }

        const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
        });

        if (error || !data.user) {
            return NextResponse.json({ error: error?.message ?? "Invalid Supabase session" }, { status: 401 });
        }

        return NextResponse.json({ userId: data.user.id });
    } catch (error) {
        console.error("Error synchronizing native auth session:", error);
        return NextResponse.json({ error: "Unable to synchronize native auth session" }, { status: 500 });
    }
}
