'use client';

import { LoaderCircle } from 'lucide-react';

export default function LogsLoading() {
    return (
        <div className="flex items-center justify-center h-[50vh]">
            <LoaderCircle className="h-8 w-8 animate-spin text-[var(--color-accent)]" />
        </div>
    );
}
