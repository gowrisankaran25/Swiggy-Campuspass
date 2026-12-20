import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import { inr } from '../lib/utils'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
)

ChartJS.defaults.font.family = '"Plus Jakarta Sans Variable", Plus Jakarta Sans, system-ui, sans-serif'
ChartJS.defaults.font.size = 11
ChartJS.defaults.font.weight = 600
ChartJS.defaults.color = '#7B746D'

const grid = {
  color: 'rgba(28, 25, 23, 0.06)',
  drawBorder: false,
  tickLength: 0,
}

const baseTooltip = {
  backgroundColor: '#1C1917',
  titleFont: { size: 12, weight: '700' },
  bodyFont: { size: 12, weight: '600' },
  padding: 12,
  cornerRadius: 12,
  boxPadding: 5,
  displayColors: true,
  boxWidth: 8,
  boxHeight: 8,
  usePointStyle: true,
}

export function SpendTrendChart({ data = [], height = 260 }) {
  const chartData = {
    labels: data.map((d) => d.label),
    datasets: [
      {
        label: 'Spend',
        data: data.map((d) => d.spend),
        borderColor: '#FC8019',
        backgroundColor: (ctx) => {
          const { chart } = ctx
          const { ctx: c, chartArea } = chart
          if (!chartArea) return 'rgba(252,128,25,0.15)'
          const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom)
          gradient.addColorStop(0, 'rgba(252,128,25,0.28)')
          gradient.addColorStop(1, 'rgba(252,128,25,0.02)')
          return gradient
        },
        fill: true,
        tension: 0.42,
        borderWidth: 2.5,
        pointRadius: 3.5,
        pointHoverRadius: 6,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#FC8019',
        pointBorderWidth: 2.5,
      },
      {
        label: 'Saved',
        data: data.map((d) => d.savings),
        borderColor: '#0E9F6E',
        backgroundColor: 'transparent',
        fill: false,
        tension: 0.42,
        borderWidth: 2.5,
        borderDash: [5, 5],
        pointRadius: 3.5,
        pointHoverRadius: 6,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#0E9F6E',
        pointBorderWidth: 2.5,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 16 },
      },
      tooltip: {
        ...baseTooltip,
        callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${inr(ctx.parsed.y)}` },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false } },
      y: {
        beginAtZero: true,
        grid,
        border: { display: false },
        ticks: { callback: (v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`), maxTicksLimit: 5 },
      },
    },
  }
  return (
    <div className="chart-wrap" style={{ height }}>
      <Line data={chartData} options={options} />
    </div>
  )
}

export function RevenueBarChart({ data = [], height = 250, labelKey = 'label', valueKey = 'revenue', color = '#FC8019', money = true }) {
  const chartData = {
    labels: data.map((d) => d[labelKey]),
    datasets: [
      {
        label: money ? 'Revenue' : 'Orders',
        data: data.map((d) => d[valueKey]),
        backgroundColor: (ctx) => {
          const { chart } = ctx
          const { ctx: c, chartArea } = chart
          if (!chartArea) return color
          const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom)
          gradient.addColorStop(0, color)
          gradient.addColorStop(1, `${color}66`)
          return gradient
        },
        hoverBackgroundColor: color,
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 30,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        ...baseTooltip,
        displayColors: false,
        callbacks: { label: (ctx) => (money ? ` ${inr(ctx.parsed.y)}` : ` ${ctx.parsed.y} orders`) },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false } },
      y: {
        beginAtZero: true,
        grid,
        border: { display: false },
        ticks: {
          maxTicksLimit: 5,
          callback: (v) => (money ? (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`) : v),
        },
      },
    },
  }
  return (
    <div className="chart-wrap" style={{ height }}>
      <Bar data={chartData} options={options} />
    </div>
  )
}

export function GmvTrendChart({ data = [], height = 280 }) {
  const chartData = {
    labels: data.map((d) => d.label),
    datasets: [
      {
        label: 'GMV',
        data: data.map((d) => d.gmv),
        backgroundColor: 'rgba(252,128,25,0.9)',
        hoverBackgroundColor: '#EA6A0A',
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 26,
        order: 2,
      },
      {
        label: 'Commission + Pass revenue',
        data: data.map((d) => d.total_revenue),
        type: 'line',
        borderColor: '#1C1917',
        backgroundColor: '#1C1917',
        tension: 0.4,
        borderWidth: 2.4,
        pointRadius: 3.5,
        pointBackgroundColor: '#fff',
        pointBorderWidth: 2,
        order: 1,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 14 },
      },
      tooltip: {
        ...baseTooltip,
        callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${inr(ctx.parsed.y)}` },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { display: false } },
      y: {
        beginAtZero: true,
        grid,
        border: { display: false },
        ticks: { callback: (v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`), maxTicksLimit: 5 },
      },
    },
  }
  return (
    <div className="chart-wrap" style={{ height }}>
      <Bar data={chartData} options={options} />
    </div>
  )
}

export function DoughnutChart({ labels = [], values = [], colors = [], height = 220, money = false }) {
  const total = values.reduce((a, b) => a + b, 0)
  const chartData = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: colors.length ? colors : ['#FC8019', '#0E9F6E', '#1C1917', '#D99A00', '#8B5CF6', '#0EA5E9'],
        borderWidth: 3,
        borderColor: '#ffffff',
        hoverOffset: 6,
        borderRadius: 5,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: { display: false },
      tooltip: {
        ...baseTooltip,
        callbacks: {
          label: (ctx) => {
            const val = ctx.parsed
            const pct = total ? Math.round((val / total) * 100) : 0
            return ` ${ctx.label}: ${money ? inr(val) : val} (${pct}%)`
          },
        },
      },
    },
  }
  return (
    <div className="chart-wrap" style={{ height }}>
      <Doughnut data={chartData} options={options} />
    </div>
  )
}
