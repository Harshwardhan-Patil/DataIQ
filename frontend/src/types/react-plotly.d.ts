/**
 * Type declarations for react-plotly.js
 * This file provides TypeScript support for the react-plotly.js library
 */

declare module 'react-plotly.js' {
  import { Component } from 'react';
  import { PlotParams } from 'plotly.js';

  export interface PlotProps extends Partial<PlotParams> {
    data: Partial<PlotParams['data']>;
    layout?: Partial<PlotParams['layout']>;
    config?: Partial<PlotParams['config']>;
    frames?: Partial<PlotParams['frames']>;
    style?: React.CSSProperties;
    className?: string;
    useResizeHandler?: boolean;
    debug?: boolean;
    onInitialized?: (figure: Readonly<Figure>, graphDiv: Readonly<HTMLElement>) => void;
    onUpdate?: (figure: Readonly<Figure>, graphDiv: Readonly<HTMLElement>) => void;
    onPurge?: (figure: Readonly<Figure>, graphDiv: Readonly<HTMLElement>) => void;
    onError?: (err: Readonly<Error>) => void;
    onSelected?: (event: Readonly<PlotSelectionEvent>) => void;
    onDeselect?: () => void;
    onHover?: (event: Readonly<PlotHoverEvent>) => void;
    onUnhover?: (event: Readonly<PlotHoverEvent>) => void;
    onClick?: (event: Readonly<PlotMouseEvent>) => void;
    onClickAnnotation?: (event: Readonly<ClickAnnotationEvent>) => void;
    onDoubleClick?: () => void;
    onRelayout?: (event: Readonly<PlotRelayoutEvent>) => void;
    onRestyle?: (event: Readonly<PlotRestyleEvent>) => void;
    onRedraw?: () => void;
    onAnimated?: () => void;
    onLegendClick?: (event: Readonly<LegendClickEvent>) => boolean;
    onLegendDoubleClick?: (event: Readonly<LegendClickEvent>) => boolean;
    onSliderChange?: (event: Readonly<SliderChangeEvent>) => void;
    onSliderEnd?: (event: Readonly<SliderEndEvent>) => void;
    onSliderStart?: (event: Readonly<SliderStartEvent>) => void;
    onTransitioning?: () => void;
    onTransitionInterrupted?: () => void;
    onFrames?: () => void;
    divId?: string;
    revision?: number;
  }

  export interface Figure {
    data: PlotParams['data'];
    layout: PlotParams['layout'];
    frames: PlotParams['frames'];
  }

  export interface PlotSelectionEvent {
    points: PlotDatum[];
  }

  export interface PlotHoverEvent {
    points: PlotDatum[];
    event: MouseEvent;
  }

  export interface PlotMouseEvent {
    points: PlotDatum[];
    event: MouseEvent;
  }

  export interface PlotDatum {
    data: PlotParams['data'][0];
    fullData: PlotParams['data'][0];
    curveNumber: number;
    pointNumber: number;
    pointNumbers?: number[];
    pointIndex: number;
    x: number | string | Date;
    y: number | string | Date;
    z?: number | string | Date;
  }

  export interface ClickAnnotationEvent {
    index: number;
    annotation: Partial<Annotations>;
    fullAnnotation: Annotations;
    event: MouseEvent;
  }

  export interface PlotRelayoutEvent {
    [key: string]: any;
  }

  export interface PlotRestyleEvent extends Array<any> {
    0: any;
    1: number[];
  }

  export interface LegendClickEvent {
    curveNumber: number;
    expandedIndex: number;
    data: PlotParams['data'];
    layout: PlotParams['layout'];
    event: MouseEvent;
  }

  export interface SliderChangeEvent {
    slider: Slider;
    step: SliderStep;
    interaction: boolean;
    previousActive: number;
  }

  export interface SliderEndEvent extends SliderChangeEvent {}
  export interface SliderStartEvent extends SliderChangeEvent {}

  export interface Slider {
    active: number;
    steps: SliderStep[];
  }

  export interface SliderStep {
    method: string;
    args: any[];
    label: string;
    value: string;
    visible: boolean;
    execute: boolean;
  }

  export interface Annotations {
    text: string;
    x: number | string | Date;
    y: number | string | Date;
    showarrow?: boolean;
    arrowhead?: number;
    ax?: number;
    ay?: number;
  }

  export default class Plot extends Component<PlotProps> {}
}
