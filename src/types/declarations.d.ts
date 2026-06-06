/* Ambient module declarations for native libraries that don't ship complete
 * TypeScript types, so the project typechecks without the native build. */

declare module 'react-native-razorpay' {
  export interface CheckoutOptions {
    key: string;
    amount: number;
    currency?: string;
    order_id?: string;
    name?: string;
    description?: string;
    prefill?: { name?: string; email?: string; contact?: string };
    theme?: { color?: string };
    [key: string]: unknown;
  }
  export interface CheckoutResponse {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }
  const RazorpayCheckout: {
    open(options: CheckoutOptions): Promise<CheckoutResponse>;
  };
  export default RazorpayCheckout;
}

declare module 'react-native-chart-kit' {
  import { ComponentType } from 'react';
  import { ViewStyle } from 'react-native';
  export interface ChartConfig {
    backgroundGradientFrom?: string;
    backgroundGradientTo?: string;
    color?: (opacity?: number) => string;
    labelColor?: (opacity?: number) => string;
    decimalPlaces?: number;
    barPercentage?: number;
    [key: string]: unknown;
  }
  export interface ChartProps {
    data: any;
    width: number;
    height: number;
    chartConfig: ChartConfig;
    bezier?: boolean;
    style?: ViewStyle;
    fromZero?: boolean;
    showValuesOnTopOfBars?: boolean;
    yAxisLabel?: string;
    yAxisSuffix?: string;
    [key: string]: unknown;
  }
  export const LineChart: ComponentType<ChartProps>;
  export const BarChart: ComponentType<ChartProps>;
  export const PieChart: ComponentType<any>;
}
