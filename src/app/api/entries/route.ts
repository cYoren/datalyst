import { NextResponse } from 'next/server';
import { EntryService } from '@/services/entry.service';
import { createEntrySchema } from '@/lib/validations';
import { createClient } from '@/lib/supabase/server';
import { getErrorStatus } from '@/lib/error-utils';
import { entriesQuerySchema } from '@/lib/api-schemas';
import { invalidInputResponse, parseJsonBody, parseQuery } from '@/lib/api-validation';

export async function GET(request: Request) {
    try {
        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedQuery = parseQuery(request, entriesQuerySchema);
        if (!parsedQuery.success) return invalidInputResponse(parsedQuery.error);
        const { startDate, endDate } = parsedQuery.data;

        const entries = await EntryService.getEntries(
            user.id,
            new Date(startDate),
            new Date(endDate)
        );
        return NextResponse.json(entries);
    } catch (error) {
        console.error('Error fetching entries:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedBody = await parseJsonBody(request, createEntrySchema);
        if (!parsedBody.success) return invalidInputResponse(parsedBody.error);
        const body = parsedBody.data;

        const entry = await EntryService.createEntry(user.id, body);
        return NextResponse.json(entry, { status: 201 });
    } catch (error) {
        const status = getErrorStatus(error);
        if (status) {
            return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid entry' }, { status });
        }
        console.error(error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
