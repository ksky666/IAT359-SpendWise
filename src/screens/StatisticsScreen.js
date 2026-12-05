import React, { useState, useMemo } from "react";
import { View, Text, StyleSheet, Pressable, Modal } from "react-native";

import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../ThemeContext";
import { useCurrency } from "../CurrencyContext";

import { getDateKey } from "../ExpenseRow";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const CATEGORIES = [
  "Shopping",
  "Travel",
  "Entertainment",
  "Food & Drinks",
  "Hobby",
  "Other",
];

// Bubble colors from darkest to lightest.
const BUBBLE_COLORS = [
  "#15392B",
  "#4A915E",
  "#8DBB91",
  "#B9D3A9",
  "#DEE7C8",
  "#EAF0DE",
];

// Calculate bubble sizes and positions.
function createBubbles(categoryData, width, height) {
  if (!categoryData.length || width <= 0 || height <= 0) {
    return [];
  }

  const sorted = [...categoryData].sort((a, b) => b.amount - a.amount);

  const maxAmount = sorted[0].amount;
  const gap = 2;

  // Preferred positions based on spending rank.
  const anchors = [
    { x: 0.34, y: 1 },
    { x: 0.2, y: 0.2 },
    { x: 0.8, y: 0.45 },
    { x: 0.79, y: 0.12 },
    { x: 0.5, y: 0.32 },
    { x: 0.85, y: 0.68 },
  ];

  const initialRadius = Math.min(width * 0.43, height * 0.32);

  // Reduce bubble sizes if they cannot fit.
  for (let scale = 1; scale >= 0.2; scale -= 0.04) {
    const bubbles = [];
    let failed = false;

    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i];

      // Bubble area represents the expense amount.
      const radius =
        Math.max(
          Math.min(40, initialRadius),
          Math.sqrt(item.amount / maxAmount) * initialRadius,
        ) * scale;

      const anchor = anchors[i] || {
        x: 0.5,
        y: 0.3,
      };

      // Allow larger bubbles to extend slightly
      // beyond the screen edges.
      const bleed = radius > 65 ? radius * 0.15 : 0;

      const minX = radius - bleed;
      const maxX = width - radius + bleed;

      if (minX > maxX || radius * 2 > height) {
        failed = true;
        break;
      }

      // Keep the largest bubble at the bottom-left.
      if (i === 0) {
        bubbles.push({
          ...item,
          radius,
          x: Math.max(minX, Math.min(maxX, width * anchor.x)),
          y: height - radius,
        });

        continue;
      }

      const targetX = width * anchor.x;
      const targetY = height * anchor.y;

      let bestPosition = null;
      let bestScore = Infinity;

      const largestBubble = bubbles[0];

      const maxY = Math.min(height - radius, largestBubble.y);

      // Search for a position without overlapping.
      for (let y = radius; y <= maxY; y += 3) {
        for (let x = minX; x <= maxX; x += 3) {
          const overlaps = bubbles.some((bubble) => {
            const distance = Math.hypot(x - bubble.x, y - bubble.y);

            return distance < radius + bubble.radius + gap;
          });

          if (overlaps) continue;

          // Find the distance to the nearest bubble.
          const nearestGap = Math.min(
            ...bubbles.map((bubble) => {
              return (
                Math.hypot(x - bubble.x, y - bubble.y) - radius - bubble.radius
              );
            }),
          );

          // Prefer positions close to the intended
          // layout and other bubbles.
          const score = Math.hypot(x - targetX, y - targetY) + nearestGap * 1.5;

          if (score < bestScore) {
            bestScore = score;
            bestPosition = { x, y };
          }
        }
      }

      if (!bestPosition) {
        failed = true;
        break;
      }

      bubbles.push({
        ...item,
        radius,
        ...bestPosition,
      });
    }

    if (!failed) {
      return bubbles;
    }
  }

  return [];
}

function StatisticsContent({ expenses = [] }) {
  const { colors, isDark } = useTheme();
  const {
    defaultCurrency,
    convertFromCad,
    formatFromCad,
    currencyLoading,
    currencyError,
  } = useCurrency();

  const currencyReady = !currencyLoading && !currencyError;
  const styles = createStyles(colors, isDark);

  // Measure the available chart area.
  const [chartSize, setChartSize] = useState({
    width: 0,
    height: 0,
  });

  const chartWidth = chartSize.width;
  const chartHeight = chartSize.height;

  // Set the current month as the default.
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();

    return {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
    };
  });

  const [pickerYear, setPickerYear] = useState(null);

  const monthLabel =
    `${MONTH_NAMES[selectedMonth.month - 1]} ` + `${selectedMonth.year}`;

  const monthKey = `${selectedMonth.year}-${String(
    selectedMonth.month,
  ).padStart(2, "0")}`;

  // Filter expenses and calculate category totals.
  const { categoryData, totalExpenses } = useMemo(() => {
    const monthlyExpenses = expenses.filter(
      (expense) => getDateKey(expense.date).slice(0, 7) === monthKey,
    );

    const categoryTotals = {};

    monthlyExpenses.forEach((expense) => {
      const amountCad =
        expense.currency === "CAD" ? expense.amount : expense.amountCad;

      if (!Number.isFinite(amountCad) || amountCad <= 0) {
        return;
      }

      const category = CATEGORIES.includes(expense.category)
        ? expense.category
        : "Other";

      // Store amounts in cents to avoid
      // floating-point rounding errors.
      categoryTotals[category] =
        (categoryTotals[category] || 0) + Math.round(amountCad * 100);
    });

    // Sort categories by amount from largest
    // to smallest and assign bubble colors.
    const categoryData = Object.entries(categoryTotals)
      .map(([category, amount]) => ({
        category,
        amount: amount / 100,
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, index, array) => {
        const colorIndex =
          array.length === 1
            ? 0
            : Math.round(
                (index / (array.length - 1)) * (BUBBLE_COLORS.length - 1),
              );

        return {
          ...item,
          color: BUBBLE_COLORS[colorIndex],
          textColor: colorIndex === 0 ? "#FFFFFF" : "#15392B",
        };
      });

    // Calculate total monthly expenses.
    const totalExpenses =
      Object.values(categoryTotals).reduce(
        (total, amount) => total + amount,
        0,
      ) / 100;

    return {
      categoryData,
      totalExpenses,
    };
  }, [expenses, monthKey]);

  // Calculate bubble layout only when the data
  // or available screen size changes.
  const bubbles = useMemo(
    () => createBubbles(categoryData, chartWidth, chartHeight),
    [categoryData, chartWidth, chartHeight],
  );

  function openMonthPicker() {
    setPickerYear(selectedMonth.year);
  }

  function selectMonth(month) {
    setSelectedMonth({
      year: pickerYear,
      month,
    });

    setPickerYear(null);
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.content}>
        {/* Page title */}
        <Text style={styles.title}>Monthly Expenses</Text>

        {/* Month selector and total expenses */}
        <View style={styles.summaryRow}>
          <Pressable
            style={styles.monthButton}
            onPress={openMonthPicker}
            accessibilityRole="button"
            accessibilityLabel={`Select month, ${monthLabel}`}
          >
            <Text style={styles.monthText}>{monthLabel}</Text>

            <Ionicons name="chevron-down" size={18} color={colors.primary} />
          </Pressable>

          <View style={styles.totalCard}>
            <Text
              style={styles.totalAmount}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {currencyReady
                ? convertFromCad(totalExpenses).toFixed(2)
                : currencyLoading
                  ? "Loading..."
                  : "Unavailable"}
            </Text>

            <Text style={styles.totalLabel}>Total Expenses</Text>

            <Text style={styles.currencyLabel}>
              {currencyReady ? defaultCurrency : ""}
            </Text>
          </View>
        </View>

        {/* Bubble chart */}
        {categoryData.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons
              name="document-text-outline"
              size={60}
              color={colors.secondary}
            />

            <Text style={styles.emptyTitle}>No expenses yet</Text>

            <Text style={styles.emptyText}>
              No expenses recorded for this month.
            </Text>
          </View>
        ) : (
          <View
            style={styles.chart}
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;

              setChartSize((previous) =>
                previous.width === width && previous.height === height
                  ? previous
                  : { width, height },
              );
            }}
          >
            {bubbles.map((bubble) => (
              <View
                key={bubble.category}
                accessible
                accessibilityLabel={
                  `${bubble.category}, ` +
                  (currencyReady
                    ? formatFromCad(bubble.amount)
                    : "Amount unavailable")
                }
                style={[
                  styles.bubble,
                  {
                    width: bubble.radius * 2,
                    height: bubble.radius * 2,
                    borderRadius: bubble.radius,
                    left: bubble.x - bubble.radius,
                    top: bubble.y - bubble.radius,
                    backgroundColor: bubble.color,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.categoryLabel,
                    {
                      color: bubble.textColor,
                      fontSize: Math.min(16, bubble.radius * 0.22),
                    },
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                >
                  {bubble.category}
                </Text>

                <Text
                  style={[
                    styles.bubbleAmount,
                    {
                      color: bubble.textColor,
                      fontSize: Math.min(30, bubble.radius * 0.38),
                    },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {currencyReady
                    ? convertFromCad(bubble.amount).toFixed(2)
                    : "—"}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Month picker */}
      <Modal
        visible={pickerYear !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerYear(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard} accessibilityViewIsModal>
            <Text style={styles.modalTitle}>Select month</Text>

            <View style={styles.yearRow}>
              <Pressable
                style={styles.yearArrow}
                onPress={() => setPickerYear((year) => year - 1)}
                accessibilityLabel="Previous year"
                accessibilityRole="button"
              >
                <Ionicons
                  name="chevron-back"
                  size={22}
                  color={colors.primary}
                />
              </Pressable>

              <Text style={styles.modalTitle}>{pickerYear}</Text>

              <Pressable
                style={styles.yearArrow}
                onPress={() => setPickerYear((year) => year + 1)}
                accessibilityLabel="Next year"
                accessibilityRole="button"
              >
                <Ionicons
                  name="chevron-forward"
                  size={22}
                  color={colors.primary}
                />
              </Pressable>
            </View>

            <View style={styles.monthGrid}>
              {MONTH_NAMES.map((name, index) => {
                const month = index + 1;

                const selected =
                  selectedMonth.year === pickerYear &&
                  selectedMonth.month === month;

                return (
                  <Pressable
                    key={name}
                    onPress={() => selectMonth(month)}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected,
                    }}
                    style={[
                      styles.monthOption,
                      selected && styles.selectedOption,
                    ]}
                  >
                    <Text style={styles.optionText}>{name.slice(0, 3)}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setPickerYear(null)}
            >
              <Text style={styles.optionText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function StatisticsScreen(props) {
  return (
    <SafeAreaProvider>
      <StatisticsContent {...props} />
    </SafeAreaProvider>
  );
}

// Create styles based on the current appearance.
function createStyles(colors, isDark) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      flex: 1,
      width: "100%",
      maxWidth: 540,
      alignSelf: "center",
      paddingHorizontal: 24,
      paddingTop: 38,
      paddingBottom: 0,
    },

    title: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: -0.8,
      marginBottom: 24,
    },

    summaryRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      marginBottom: 16,
    },

    monthButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: isDark ? "#293D32" : "#EAF0DE",
      paddingHorizontal: 12,
      paddingVertical: 16,
      borderRadius: 14,
      gap: 6,
    },

    monthText: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: "500",
      color: colors.primary,
    },

    totalCard: {
      flex: 1,
      backgroundColor: colors.sage,
      borderRadius: 18,
      padding: 16,
    },

    totalAmount: {
      fontSize: 32,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: -0.8,
    },

    totalLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.primary,
      marginTop: 6,
    },

    currencyLabel: {
      fontSize: 12,
      color: isDark ? "#AAB8AC" : "#73796B",
      marginTop: 4,
    },

    // Fill the remaining screen space.
    chart: {
      flex: 1,
      position: "relative",
      marginHorizontal: -24,
      overflow: "hidden",
    },

    bubble: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 10,
    },

    categoryLabel: {
      fontWeight: "500",
      textAlign: "center",
    },

    bubbleAmount: {
      fontWeight: "700",
      textAlign: "center",
      marginTop: 4,
    },

    emptyState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
      transform: [{ translateY: -60 }],
    },

    emptyTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.primary,
      marginTop: 18,
    },

    emptyText: {
      fontSize: 14,
      color: isDark ? "#AAB8AC" : "#73796B",
      textAlign: "center",
      marginTop: 8,
    },

    modalOverlay: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
      backgroundColor: "rgba(0, 0, 0, 0.35)",
    },

    modalCard: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.background,
      borderRadius: 20,
      padding: 20,
    },

    modalTitle: {
      color: colors.primary,
      fontSize: 18,
      fontWeight: "700",
    },

    yearRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginVertical: 12,
    },

    yearArrow: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },

    monthGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 8,
    },

    monthOption: {
      width: "23%",
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isDark ? "#293D32" : "#EAF0DE",
      borderRadius: 10,
    },

    selectedOption: {
      backgroundColor: colors.sage,
      borderWidth: 2,
      borderColor: colors.secondary,
    },

    optionText: {
      color: colors.primary,
      fontSize: 15,
      fontWeight: "600",
    },

    cancelButton: {
      alignSelf: "flex-end",
      padding: 12,
      marginTop: 8,
    },
  });
}
