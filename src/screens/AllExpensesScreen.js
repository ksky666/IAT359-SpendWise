import React, { useState } from "react";
import {
  SectionList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Modal,
  ScrollView,
  Keyboard,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../ThemeContext";

import ExpenseRow, {
  ExpenseDateHeader,
  categoryStyles,
  getDateKey,
} from "../ExpenseRow";

function createUI(colors, isDark) {
  return {
    text: colors.primary,
    muted: isDark ? "#AAB8AC" : "#73796B",
    expenseBackground: isDark ? "#293D32" : "#EAF0DE",
    border: isDark ? "#35483D" : "#DDE3D5",
  };
}

const categories = Object.keys(categoryStyles);

// Format month filter label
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

function formatMonth(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);

  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function AllExpensesContent({ navigation, expenses = [] }) {
  const { colors, isDark } = useTheme();
  const ui = createUI(colors, isDark);
  const styles = createStyles(colors, isDark);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  // Generate available months from expense records
  const availableMonths = [
    ...new Set(
      expenses
        .map((expense) => getDateKey(expense.date).slice(0, 7))
        .filter(Boolean),
    ),
  ].sort((a, b) => b.localeCompare(a));

  // Search and filter expenses
  const filteredExpenses = expenses
    .filter((expense) => {
      const expenseName = expense.expenseName ?? expense.name ?? "";

      const location = expense.location ?? expense.store ?? "";

      const category = expense.category ?? "";

      const query = searchQuery.trim().toLowerCase();

      const matchesSearch =
        expenseName.toLowerCase().includes(query) ||
        location.toLowerCase().includes(query) ||
        category.toLowerCase().includes(query);

      const matchesMonth =
        !selectedMonth ||
        getDateKey(expense.date).slice(0, 7) === selectedMonth;

      const matchesCategory =
        !selectedCategory || category === selectedCategory;

      return matchesSearch && matchesMonth && matchesCategory;
    })
    .sort((a, b) => getDateKey(b.date).localeCompare(getDateKey(a.date)));

  // Group expenses by date
  const groupedExpenses = {};

  filteredExpenses.forEach((expense) => {
    const dateKey = getDateKey(expense.date) || "unknown";

    if (!groupedExpenses[dateKey]) {
      groupedExpenses[dateKey] = [];
    }

    groupedExpenses[dateKey].push(expense);
  });

  // Convert grouped expenses into SectionList data
  const sections = Object.entries(groupedExpenses).map(([dateKey, data]) => ({
    key: dateKey,
    data,
  }));

  const hasActiveFilters =
    searchQuery.length > 0 || selectedMonth !== "" || selectedCategory !== "";

  // Clear search and filters
  function resetFilters() {
    setSearchQuery("");
    setSelectedMonth("");
    setSelectedCategory("");
    Keyboard.dismiss();
  }

  // Render individual expense
  function renderExpense({ item: expense }) {
    return (
      <ExpenseRow
        expense={expense}
        showReceipt={true}
        onPress={() =>
          navigation.navigate("ExpenseDetails", {
            expenseId: expense.id,
          })
        }
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={26} color={colors.primary} />
          </Pressable>

          <Text style={styles.title}>All Expenses</Text>

          <Pressable
            onPress={resetFilters}
            style={styles.headerButton}
            accessibilityRole="button"
            accessibilityLabel="Reset all filters"
            hitSlop={8}
          >
            <Ionicons
              name="filter-outline"
              size={25}
              color={hasActiveFilters ? colors.secondary : colors.primary}
            />

            {hasActiveFilters && <View style={styles.filterDot} />}
          </Pressable>
        </View>

        {/* Search bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={23} color={ui.muted} />

          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search expenses"
            placeholderTextColor={ui.muted}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search expenses"
          />

          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => setSearchQuery("")}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={20} color={ui.muted} />
            </Pressable>
          )}
        </View>

        {/* Filter buttons */}
        <View style={styles.filterRow}>
          {/* Month filter */}
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              setShowMonthPicker(true);
            }}
            style={[
              styles.filterButton,
              selectedMonth && styles.activeFilterButton,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Filter by month"
          >
            <Text style={styles.filterText} numberOfLines={1}>
              {selectedMonth ? formatMonth(selectedMonth) : "All months"}
            </Text>

            <Ionicons name="chevron-down" size={18} color={colors.primary} />
          </Pressable>

          {/* Category filter */}
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              setShowCategoryPicker(true);
            }}
            style={[
              styles.filterButton,
              selectedCategory && styles.activeFilterButton,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Filter by category"
          >
            <Text style={styles.filterText} numberOfLines={1}>
              {selectedCategory || "All categories"}
            </Text>

            <Ionicons name="chevron-down" size={18} color={colors.primary} />
          </Pressable>
        </View>

        {/* Grouped expense list */}
        <SectionList
          sections={sections}
          renderItem={renderExpense}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <ExpenseDateHeader
              date={section.key === "unknown" ? null : section.key}
            />
          )}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name={hasActiveFilters ? "search-outline" : "receipt-outline"}
                size={42}
                color={ui.muted}
              />

              <Text style={styles.emptyTitle}>
                {hasActiveFilters ? "No matching expenses" : "No expenses yet"}
              </Text>

              <Text style={styles.emptyText}>
                {hasActiveFilters
                  ? "Try another search or change your filters."
                  : "Your expenses will appear here."}
              </Text>

              {hasActiveFilters && (
                <Pressable
                  onPress={resetFilters}
                  style={styles.resetButton}
                  accessibilityRole="button"
                >
                  <Text style={styles.resetText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          }
        />
      </View>

      {/* Month picker modal */}
      <Modal
        visible={showMonthPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMonthPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setShowMonthPicker(false)}
            accessibilityRole="button"
            accessibilityLabel="Close month picker"
          />

          <View style={styles.modalCard} accessibilityViewIsModal>
            <Text style={styles.modalTitle}>Select month</Text>

            <ScrollView
              style={styles.modalList}
              showsVerticalScrollIndicator={false}
            >
              <Pressable
                style={styles.modalOption}
                onPress={() => {
                  setSelectedMonth("");
                  setShowMonthPicker(false);
                }}
                accessibilityRole="button"
                accessibilityState={{
                  selected: selectedMonth === "",
                }}
              >
                <Text style={styles.modalOptionText}>All months</Text>

                {!selectedMonth && (
                  <Ionicons
                    name="checkmark"
                    size={23}
                    color={colors.secondary}
                  />
                )}
              </Pressable>

              {availableMonths.map((month) => (
                <Pressable
                  key={month}
                  style={styles.modalOption}
                  onPress={() => {
                    setSelectedMonth(month);
                    setShowMonthPicker(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: selectedMonth === month,
                  }}
                >
                  <Text style={styles.modalOptionText}>
                    {formatMonth(month)}
                  </Text>

                  {selectedMonth === month && (
                    <Ionicons
                      name="checkmark"
                      size={23}
                      color={colors.secondary}
                    />
                  )}
                </Pressable>
              ))}
            </ScrollView>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setShowMonthPicker(false)}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Category picker modal */}
      <Modal
        visible={showCategoryPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setShowCategoryPicker(false)}
            accessibilityRole="button"
            accessibilityLabel="Close category picker"
          />

          <View style={styles.modalCard} accessibilityViewIsModal>
            <Text style={styles.modalTitle}>Select category</Text>

            <ScrollView
              style={styles.modalList}
              showsVerticalScrollIndicator={false}
            >
              <Pressable
                style={styles.modalOption}
                onPress={() => {
                  setSelectedCategory("");
                  setShowCategoryPicker(false);
                }}
                accessibilityRole="button"
                accessibilityState={{
                  selected: selectedCategory === "",
                }}
              >
                <Text style={styles.modalOptionText}>All categories</Text>

                {!selectedCategory && (
                  <Ionicons
                    name="checkmark"
                    size={23}
                    color={colors.secondary}
                  />
                )}
              </Pressable>

              {categories.map((category) => (
                <Pressable
                  key={category}
                  style={styles.modalOption}
                  onPress={() => {
                    setSelectedCategory(category);
                    setShowCategoryPicker(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: selectedCategory === category,
                  }}
                >
                  <View style={styles.categoryOption}>
                    <Ionicons
                      name={categoryStyles[category].icon}
                      size={23}
                      color={categoryStyles[category].color}
                    />

                    <Text style={styles.modalOptionText}>{category}</Text>
                  </View>

                  {selectedCategory === category && (
                    <Ionicons
                      name="checkmark"
                      size={23}
                      color={colors.secondary}
                    />
                  )}
                </Pressable>
              ))}
            </ScrollView>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setShowCategoryPicker(false)}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function AllExpensesScreen(props) {
  return (
    <SafeAreaProvider>
      <AllExpensesContent {...props} />
    </SafeAreaProvider>
  );
}

function createStyles(colors, isDark) {
  const ui = createUI(colors, isDark);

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
    },

    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 24,
    },

    headerButton: {
      width: 32,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
    },

    title: {
      flex: 1,
      color: ui.text,
      fontSize: 28,
      fontWeight: "800",
      letterSpacing: -0.8,
      textAlign: "center",
    },

    filterDot: {
      position: "absolute",
      top: 1,
      right: 1,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.secondary,
    },

    // Search bar
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: ui.expenseBackground,
      borderRadius: 16,
      minHeight: 52,
      paddingHorizontal: 15,
      gap: 10,
      marginBottom: 12,
    },

    searchInput: {
      flex: 1,
      color: ui.text,
      fontSize: 16,
      paddingVertical: 12,
    },

    // Filter buttons
    filterRow: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 12,
    },

    filterButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: ui.border,
      borderRadius: 14,
      paddingHorizontal: 12,
      minHeight: 48,
      gap: 6,
    },

    activeFilterButton: {
      backgroundColor: ui.expenseBackground,
      borderColor: colors.secondary,
    },

    filterText: {
      flex: 1,
      color: ui.text,
      fontSize: 14,
      fontWeight: "500",
    },

    listContent: {
      paddingBottom: 24,
    },

    // Empty state
    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 65,
      paddingHorizontal: 20,
    },

    emptyTitle: {
      color: ui.text,
      fontSize: 18,
      fontWeight: "700",
      marginTop: 16,
    },

    emptyText: {
      color: ui.muted,
      fontSize: 14,
      textAlign: "center",
      lineHeight: 21,
      marginTop: 8,
    },

    resetButton: {
      backgroundColor: ui.expenseBackground,
      borderRadius: 12,
      paddingHorizontal: 20,
      paddingVertical: 12,
      marginTop: 18,
    },

    resetText: {
      color: ui.text,
      fontSize: 14,
      fontWeight: "600",
    },

    // Filter modals
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.35)",
      alignItems: "center",
      justifyContent: "center",
      padding: 28,
    },

    modalBackdrop: {
      ...StyleSheet.absoluteFillObject,
    },

    modalCard: {
      width: "100%",
      maxWidth: 340,
      maxHeight: "75%",
      backgroundColor: colors.background,
      borderRadius: 20,
      padding: 20,
    },

    modalTitle: {
      color: ui.text,
      fontSize: 20,
      fontWeight: "700",
      marginBottom: 12,
    },

    modalList: {
      flexGrow: 0,
    },

    modalOption: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 8,
      gap: 10,
    },

    modalOptionText: {
      color: ui.text,
      fontSize: 16,
      fontWeight: "500",
    },

    categoryOption: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    cancelButton: {
      marginTop: 12,
      paddingVertical: 14,
      borderTopWidth: 1,
      borderTopColor: ui.border,
      alignItems: "center",
    },

    cancelText: {
      color: ui.muted,
      fontSize: 16,
      fontWeight: "600",
    },
  });
}
