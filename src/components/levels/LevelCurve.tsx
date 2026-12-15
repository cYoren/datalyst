'use client';

import React, { useMemo } from 'react';
import { DotAreaChart, type DotCallout, type DotSeries } from '@/components/charts/DotAreaChart';
import { clockLabel, type Dose } from '@/lib/levels';
import { useT } from '@/i18n/client';

/**
 * Levels on the house chart: one series per dose, stacked bottom to top, logged in
 * bone and planned in the accent. Everything the panel knows (peak, bedtime,
 * floor, last cup) is handed to the chart as a callout, a rule or a footnote;
 * none of the drawing lives here.
 */

export interface CurveDose extends Dose {
    planned?: boolean;
}

interface LevelCurveProps {
    doses: CurveDose[];
    halfLifeHours: number;
    floor: number;
    unit: string;
    bedtimeMinutes: number;
    start: number;
    now: number;
    height?: number;
    lastDoseBy: number | null;
    clearsBy: number | null;
    peak: { t: number; value: number } | null;
    bedtimeLevel: number;
}

const BONE = '242, 241, 238';
const ACCENT = '157, 159, 255';
const DAY = 24 * 3_600_000;
const SAMPLE_MS = 5 * 60_000;
const HOURS = [6, 12, 18, 24];

export function LevelCurve({
    doses,
    halfLifeHours,
    floor,
    unit,
    bedtimeMinutes,
    start,
    now,
    height = 320,
    lastDoseBy,
    clearsBy,
    peak,
    bedtimeLevel,
}: LevelCurveProps) {
    const t = useT();
    const end = start + DAY;

    const series = useMemo<DotSeries[]>(
        () =>
            [...doses]
                .sort((a, b) => a.at - b.at)
                .map((dose) => {
                    const points: Array<{ x: number; y: number }> = [];
                    for (let at = dose.at; at <= end; at += SAMPLE_MS) {
                        const hoursSince = (at - dose.at) / 3_600_000;
                        points.push({ x: at, y: dose.amount * Math.pow(2, -hoursSince / halfLifeHours) });
                    }
                    return {
                        id: dose.id,
                        color: dose.planned ? ACCENT : BONE,
                        points,
                    };
                }),
        [doses, end, halfLifeHours]
    );

    const axisLabels = useMemo(
        () =>
            HOURS.map((hour) => ({
                x: start + hour * 3_600_000,
                text: String(hour % 24).padStart(2, '0'),
            })),
        [start]
    );

    const callouts = useMemo<DotCallout[]>(() => {
        const list: DotCallout[] = [];
        if (peak) {
            list.push({
                x: peak.t,
                title: t('levels.curve.peak', {
                    value: Math.round(peak.value),
                    unit: unit.toUpperCase(),
                }),
                detail: clockLabel(minutesOf(peak.t)),
                to: peak.value,
            });
        }
        list.push({
            x: start + bedtimeMinutes * 60_000,
            title: t('levels.curve.bed', { time: clockLabel(bedtimeMinutes) }),
            detail: t('levels.curve.stillInYou', {
                value: Math.round(bedtimeLevel),
                unit: unit.toUpperCase(),
            }),
        });
        return list;
    }, [bedtimeLevel, bedtimeMinutes, peak, start, t, unit]);

    const lastCup = lastDoseBy === null
        ? t('levels.curve.noDose')
        : t('levels.curve.lastDose', { time: clockLabel(minutesOf(lastDoseBy)) });
    const clears = clearsBy === null
        ? t('levels.curve.stillOver')
        : t('levels.curve.clears', { time: clockLabel(minutesOf(clearsBy)) });

    const aria = peak
        ? t('levels.curve.aria', {
              peak: Math.round(peak.value),
              unit,
              peakTime: clockLabel(minutesOf(peak.t)),
              bedtime: Math.round(bedtimeLevel),
              floor,
          })
        : t('levels.curve.ariaNoDose', {
              unit,
              bedtime: Math.round(bedtimeLevel),
              floor,
          });

    return (
        <DotAreaChart
            series={series}
            min={start}
            max={end}
            verticals={[{ x: now }]}
            height={height}
            axisLabels={axisLabels}
            rules={[{ y: floor, label: String(floor) }]}
            callouts={callouts}
            markers={doses.map((dose) => ({ x: dose.at, color: dose.planned ? ACCENT : undefined }))}
            ariaLabel={aria}
            footnote={
                <>
                    <span className="uppercase tracking-[0.08em] text-[var(--text-primary)]">
                        {lastCup}
                        <span className="ml-3 text-[var(--text-tertiary)]">{clears}</span>
                    </span>
                </>
            }
        />
    );
}

function minutesOf(time: number) {
    const date = new Date(time);
    return date.getHours() * 60 + date.getMinutes();
}
