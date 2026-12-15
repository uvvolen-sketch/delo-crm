/**
 * charts.js — Отрисовка интерактивного графика доходов и расходов через Chart.js.
 */
const DeloCharts = (() => {
  let financeChartInstance = null;

  function formatFullSoums(value) {
    return `${Math.round(Number(value) || 0).toLocaleString('ru-RU')} сум`;
  }

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      isDark,
      incomeBar: isDark ? '#6366F1' : '#4F46E5',
      expenseBar: isDark ? '#64748B' : '#8990BB',
      highlightBg: isDark ? 'rgba(99, 102, 241, 0.12)' : '#F5F5FF',
      gridColor: isDark ? 'rgba(148, 163, 184, 0.12)' : '#EDF1F6',
      tickColor: isDark ? '#94A3B8' : '#64748B',
      activeTickColor: isDark ? '#A5B4FC' : '#4F46E5',
      tooltipBg: isDark ? '#0F172A' : '#0F172A',
      tooltipText: '#F8FAFC',
    };
  }

  const currentMonthHighlightPlugin = {
    id: 'currentMonthHighlight',
    beforeDatasetsDraw(chart, args, pluginOptions) {
      const { ctx, chartArea, scales } = chart;
      if (!chartArea || !scales || !scales.x) return;

      const labelsCount = chart.data.labels.length;
      if (labelsCount === 0) return;

      const activeIndex = pluginOptions && typeof pluginOptions.activeIndex === 'number'
        ? pluginOptions.activeIndex
        : labelsCount - 1;

      const xScale = scales.x;
      const centerX = xScale.getPixelForValue(activeIndex);
      const stepWidth =
        labelsCount > 1
          ? Math.abs(xScale.getPixelForValue(1) - xScale.getPixelForValue(0))
          : chartArea.right - chartArea.left;

      const boxWidth = Math.min(stepWidth * 0.72, 92);
      const x = centerX - boxWidth / 2;
      const y = chartArea.top;
      const h = chartArea.bottom - chartArea.top;
      const radius = 10;

      ctx.save();
      ctx.fillStyle = (pluginOptions && pluginOptions.color) || '#F5F5FF';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, boxWidth, h, radius);
      } else {
        ctx.rect(x, y, boxWidth, h);
      }
      ctx.fill();
      ctx.restore();
    },
  };

  function renderFinanceChart(canvasEl, series) {
    if (!canvasEl || typeof window.Chart === 'undefined') return;

    const colors = getThemeColors();
    const labels = series.map((item) => item.label);
    const incomeData = series.map((item) => Number((item.income / 1_000_000).toFixed(2)));
    const expenseData = series.map((item) => Number((item.expense / 1_000_000).toFixed(2)));
    const rawIncome = series.map((item) => item.income);
    const rawExpense = series.map((item) => item.expense);
    const currentIndex = Math.max(0, series.findIndex((item) => item.isCurrent));

    const maxMillions = Math.max(60, ...incomeData, ...expenseData);
    const suggestedMax = Math.ceil(maxMillions / 15) * 15;

    if (financeChartInstance) {
      financeChartInstance.destroy();
      financeChartInstance = null;
    }

    financeChartInstance = new window.Chart(canvasEl, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Доходы',
            data: incomeData,
            backgroundColor: colors.incomeBar,
            borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 2, bottomRight: 2 },
            borderSkipped: false,
            barPercentage: 0.62,
            categoryPercentage: 0.46,
          },
          {
            label: 'Расходы',
            data: expenseData,
            backgroundColor: colors.expenseBar,
            borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 2, bottomRight: 2 },
            borderSkipped: false,
            barPercentage: 0.62,
            categoryPercentage: 0.46,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          currentMonthHighlight: {
            activeIndex: currentIndex,
            color: colors.highlightBg,
          },
          tooltip: {
            backgroundColor: colors.tooltipBg,
            titleColor: colors.tooltipText,
            bodyColor: colors.tooltipText,
            padding: 10,
            cornerRadius: 8,
            displayColors: true,
            boxPadding: 5,
            callbacks: {
              label(ctx) {
                const idx = ctx.dataIndex;
                const val = ctx.datasetIndex === 0 ? rawIncome[idx] : rawExpense[idx];
                return ` ${ctx.dataset.label}: ${formatFullSoums(val)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            border: {
              display: true,
              color: colors.gridColor,
            },
            ticks: {
              font: {
                family: "'Inter', sans-serif",
                size: 12,
                weight: 500,
              },
              color(ctx) {
                return ctx.index === currentIndex ? colors.activeTickColor : colors.tickColor;
              },
              padding: 6,
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax,
            border: {
              display: false,
            },
            grid: {
              color: colors.gridColor,
            },
            ticks: {
              stepSize: suggestedMax / 4,
              color: colors.tickColor,
              font: {
                family: "'Inter', sans-serif",
                size: 11.5,
              },
              padding: 8,
              callback(value) {
                return Number.isInteger(value) ? value : value.toFixed(1);
              },
            },
          },
        },
      },
      plugins: [currentMonthHighlightPlugin],
    });
  }

  return {
    renderFinanceChart,
  };
})();
