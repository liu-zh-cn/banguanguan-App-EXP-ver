// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { ChartSeries, PieSeries } from '../api/types';
import { useTheme } from '../themeContext';
import { truncateText } from '../utils/format';

type ChartProps =
  | { type: 'bar'; data: Partial<ChartSeries> & { labels?: string[]; values?: number[]; max?: number } }
  | { type: 'line'; data: Partial<ChartSeries> & { labels?: string[]; values?: number[]; max?: number } }
  | { type: 'radar'; data: Partial<ChartSeries> & { labels?: string[]; values?: number[]; max?: number } }
  | { type: 'pie'; data: Partial<PieSeries> & { items?: PieSeries['items'] } };

export function Chart({ type, data }: ChartProps) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.max(250, Math.min(windowWidth - 68, 480));
  const height = 222;

  if (type === 'pie') {
    const items = (data.items || []).filter((item) => Number(item.value) > 0);
    const total = items.reduce((sum, item) => sum + Number(item.value || 0), 0);
    if (!items.length || total <= 0) return <EmptyChart />;
    const cx = width / 2;
    const cy = 108;
    const radius = 66;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return (
      <View style={{ alignItems: 'center' }}>
        <Svg width={width} height={216}>
          <Circle cx={cx} cy={cy} r={radius} stroke={colors.fill2} strokeWidth={28} fill="none" />
          <G rotation={-90} origin={`${cx}, ${cy}`}>
            {items.map((item) => {
              const segment = (Number(item.value) / total) * circumference;
              const element = (
                <Circle
                  key={item.name}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  stroke={item.color}
                  strokeWidth={28}
                  fill="none"
                  strokeDasharray={`${Math.max(0, segment - 2)} ${Math.max(0, circumference - segment + 2)}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += segment;
              return element;
            })}
          </G>
          <SvgText x={cx} y={cy - 2} textAnchor="middle" fontSize="22" fontWeight="800" fill={colors.text}>
            {total}
          </SvgText>
          <SvgText x={cx} y={cy + 17} textAnchor="middle" fontSize="11" fill={colors.text3}>
            总人数
          </SvgText>
        </Svg>
        <View style={styles.legend}>
          {items.map((item) => (
            <View key={item.name} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: item.color }]} />
              <Text style={[styles.legendText, { color: colors.text2 }]}>{item.name} {item.value} 人</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  const labels = data.labels || [];
  const values = (data.values || []).map(Number).filter((value) => !Number.isNaN(value));
  if (!values.length) return <EmptyChart />;

  if (type === 'bar') {
    const padL = 36;
    const padR = 12;
    const padT = 24;
    const padB = 38;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const max = Number(data.max) > 0 ? Number(data.max) : Math.max(...values, 1) * 1.2;
    const slot = chartW / Math.max(values.length, 1);
    const barW = Math.min(slot * 0.52, 30);
    return (
      <Svg width={width} height={height}>
        {[0, 1, 2, 3, 4].map((index) => {
          const y = padT + (chartH * index) / 4;
          return (
            <G key={index}>
              <Line x1={padL} y1={y} x2={width - padR} y2={y} stroke={colors.fill2} strokeWidth={1} />
              <SvgText x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill={colors.text3}>
                {Math.round(max * (1 - index / 4))}
              </SvgText>
            </G>
          );
        })}
        {values.map((value, index) => {
          const barH = Math.max(0, (chartH * value) / max);
          const x = padL + slot * index + (slot - barW) / 2;
          const y = padT + chartH - barH;
          return (
            <G key={`${labels[index] || index}`}>
              <Rect x={x} y={y} width={barW} height={barH} rx={6} fill={colors.primary} />
              <SvgText x={x + barW / 2} y={Math.max(12, y - 6)} textAnchor="middle" fontSize="10" fontWeight="700" fill={colors.primaryDeep}>
                {value}
              </SvgText>
              <SvgText x={x + barW / 2} y={height - padB / 2 - 2} textAnchor="middle" fontSize="10" fill={colors.text2}>
                {truncateText(labels[index] || '', 5)}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    );
  }

  if (type === 'line') {
    const padL = 36;
    const padR = 16;
    const padT = 24;
    const padB = 38;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const upper = Math.max(...values, 1) * 1.1;
    const lower = Math.min(...values, 0) * 0.9;
    const range = upper - lower || 1;
    const step = values.length > 1 ? chartW / (values.length - 1) : 0;
    const points = values.map((value, index) => ({
      x: values.length > 1 ? padL + step * index : padL + chartW / 2,
      y: padT + chartH - ((value - lower) / range) * chartH,
    }));
    const polyline = points.map((point) => `${point.x},${point.y}`).join(' ');
    const area = points.length > 1
      ? `M ${points[0].x} ${padT + chartH} L ${points.map((point) => `${point.x} ${point.y}`).join(' L ')} L ${points[points.length - 1].x} ${padT + chartH} Z`
      : '';
    return (
      <Svg width={width} height={height}>
        {[0, 1, 2, 3, 4].map((index) => {
          const y = padT + (chartH * index) / 4;
          return (
            <G key={index}>
              <Line x1={padL} y1={y} x2={width - padR} y2={y} stroke={colors.fill2} strokeWidth={1} />
              <SvgText x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill={colors.text3}>
                {Math.round(upper - (range * index) / 4)}
              </SvgText>
            </G>
          );
        })}
        {area ? <Path d={area} fill={colors.primary} fillOpacity={0.13} /> : null}
        {points.length > 1 ? <Polyline points={polyline} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {points.map((point, index) => (
          <G key={`${labels[index] || index}-${index}`}>
            <Circle cx={point.x} cy={point.y} r={4} fill={colors.card} stroke={colors.primary} strokeWidth={2} />
            <SvgText x={point.x} y={height - padB / 2 - 2} textAnchor="middle" fontSize="10" fill={colors.text2}>
              {truncateText(labels[index] || '', 6)}
            </SvgText>
          </G>
        ))}
      </Svg>
    );
  }

  const count = Math.min(labels.length, values.length);
  if (count < 3) return <BarFallback labels={labels} values={values} max={data.max} width={width} height={height} />;
  const cx = width / 2;
  const cy = height / 2 + 4;
  const radius = Math.min(width, height) / 2 - 38;
  const max = Number(data.max) > 0 ? Number(data.max) : Math.max(...values, 1);
  const angleAt = (index: number) => -Math.PI / 2 + (Math.PI * 2 * index) / count;
  const pointAt = (index: number, ratio: number) => ({
    x: cx + Math.cos(angleAt(index)) * radius * ratio,
    y: cy + Math.sin(angleAt(index)) * radius * ratio,
  });
  const valuePoints = values.slice(0, count).map((value, index) => pointAt(index, Math.max(0, Math.min(1, value / max))));
  return (
    <Svg width={width} height={height}>
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <Polygon
          key={ratio}
          points={Array.from({ length: count }, (_, index) => pointAt(index, ratio)).map((point) => `${point.x},${point.y}`).join(' ')}
          fill="none"
          stroke={colors.fill2}
          strokeWidth={1}
        />
      ))}
      {Array.from({ length: count }, (_, index) => {
        const end = pointAt(index, 1);
        const label = pointAt(index, 1.19);
        return (
          <G key={labels[index] || index}>
            <Line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke={colors.fill2} strokeWidth={1} />
            <SvgText x={label.x} y={label.y + 3} textAnchor="middle" fontSize="10" fill={colors.text2}>
              {truncateText(labels[index] || '', 4)}
            </SvgText>
          </G>
        );
      })}
      <Polygon
        points={valuePoints.map((point) => `${point.x},${point.y}`).join(' ')}
        fill={colors.primary}
        fillOpacity={0.24}
        stroke={colors.primary}
        strokeWidth={2}
      />
      {valuePoints.map((point, index) => (
        <Circle key={index} cx={point.x} cy={point.y} r={3.5} fill={colors.primary} />
      ))}
    </Svg>
  );
}

function BarFallback({ labels, values, max, width, height }: { labels: string[]; values: number[]; max?: number; width: number; height: number }) {
  const { colors } = useTheme();
  return <Chart type="bar" data={{ labels, values, max }} />;
}

function EmptyChart() {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Text style={[styles.emptyText, { color: colors.text3 }]}>暂无数据</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { height: 200, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 13 },
  legend: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, paddingHorizontal: 4, paddingBottom: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11 },
});

