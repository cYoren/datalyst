import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { EntryService } from '@/services/entry.service';
import { updateEntrySchema } from '@/lib/validations';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { getErrorStatus } from '@/lib/error-utils';
import { idParamsSchema } from '@/lib/api-schemas';
import { invalidInputResponse, parseJsonBody, parseRouteParams } from '@/lib/api-validation';

/**
 * GET /api/entries/[id]
 * Get a single entry by ID
 */
export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const user = await getAuthenticatedUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedParams = await parseRouteParams(params, idParamsSchema);
        if (!parsedParams.success) return invalidInputResponse(parsedParams.error);
        const { id } = parsedParams.data;

        const entry = await prisma.habitEntry.findUnique({
            where: { id },
            include: {
                habit: {
                    select: {
                        id: true,
                        name: true,
                        icon: true,
                        color: true,
                        subvariables: {
                            where: { active: true },
                            select: {
                                id: true,
                                name: true,
                                type: true,
                                unit: true,
                                metadata: true,
                                order: true,
                            },
                            orderBy: { order: 'asc' },
                        },
                    },
                },
                subvariableEntries: {
                    include: {
                        subvariable: {
                            select: {
                                id: true,
                                name: true,
                                type: true,
                                unit: true,
                            },
                        },
                    },
                },
            },
        });

        if (!entry || entry.userId !== user.id) {
            return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
        }

        return NextResponse.json(entry);
    } catch (error) {
        console.error('Error fetching entry:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

/**
 * PATCH /api/entries/[id]
 * Update an existing entry
 */
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const user = await getAuthenticatedUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedParams = await parseRouteParams(params, idParamsSchema);
        if (!parsedParams.success) return invalidInputResponse(parsedParams.error);
        const { id } = parsedParams.data;
        const parsedBody = await parseJsonBody(request, updateEntrySchema);
        if (!parsedBody.success) return invalidInputResponse(parsedBody.error);
        const body = parsedBody.data;

        const updatedEntry = await EntryService.updateEntry(user.id, id, body);
        return NextResponse.json(updatedEntry);
    } catch (error) {
        const status = getErrorStatus(error);
        if (status) {
            return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid entry' }, { status });
        }
        if (error instanceof Error && error.message.includes('not found')) {
            return NextResponse.json({ error: error.message }, { status: 404 });
        }
        console.error('Error updating entry:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

/**
 * DELETE /api/entries/[id]
 * Delete an entry
 */
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const user = await getAuthenticatedUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedParams = await parseRouteParams(params, idParamsSchema);
        if (!parsedParams.success) return invalidInputResponse(parsedParams.error);
        const { id } = parsedParams.data;

        // Verify ownership
        const entry = await prisma.habitEntry.findUnique({
            where: { id },
        });

        if (!entry || entry.userId !== user.id) {
            return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
        }

        // Delete entry (cascade will handle subvariable entries)
        await prisma.habitEntry.delete({
            where: { id },
        });

        // Log event
        await prisma.userEvent.create({
            data: {
                userId: user.id,
                eventType: 'ENTRY_DELETED',
                entityId: id,
                metadata: JSON.stringify({ habitId: entry.habitId }),
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error deleting entry:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
