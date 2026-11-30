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
import { colors } from "../theme";

const ui = {
  text: colors.primary,
  muted: "#73796B",
  expenseBackground: "#EAF0DE",
  border: "#DDE3D5",
};

// Category icons and colours
const categoryStyles = {
  Shopping: {
    icon: "bag-handle-outline",
    background: "#EDE5F4",
    color: "#9875B4",
  },
  Travel: {
    icon: "airplane-outline",
    background: "#E3EAF5",
    color: "#567DB6",
  },
  Entertainment: {
    icon: "musical-notes-outline",
    background: "#F3E2E7",
    color: "#B56F89",
  },
  "Food & Drinks": {
    icon: "restaurant-outline",
    background: "#F1E9DA",
    color: "#B48B50",
  },
  Hobby: {
    icon: "game-controller-outline",
    background: "#E0EBDF",
    color: "#43836B",
  },
  Other: {
    icon: "ellipsis-horizontal",
    background: "#E8E9E4",
    color: "#73796B",
  },
};

const categories = Object.keys(categoryStyles);

// Support Firestore Timestamp and string dates
function getExpenseDate(date) {
  if (date?.toDate) {
    return date.toDate();
  }

  // Avoid UTC timezone conversion for calendar dates
  if (typeof date === "string") {
    const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (match) {
      const [, year, month, day] = match;

      return new Date(Number(year), Number(month) - 1, Number(day));
    }
  }

  if (!date) {
    return new Date(NaN);
  }

  return new Date(date);
}

// Convert date to YYYY-MM-DD
function getDateKey(date) {
  const parsedDate = getExpenseDate(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Format section header date
function formatExpenseDate(date) {
  const parsedDate = getExpenseDate(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown date";
  }

  return parsedDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// Format month filter label
function formatMonth(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function AllExpensesContent({ navigation, expenses = [] }) {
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
    title: dateKey === "unknown" ? "Unknown date" : formatExpenseDate(dateKey),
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
    const expenseName = expense.expenseName ?? expense.name ?? "Expense";

    const location = expense.location ?? expense.store ?? "";

    const categoryStyle =
      categoryStyles[expense.category] ?? categoryStyles.Other;

    return (
      <Pressable
        style={({ pressed }) => [styles.expenseCard, pressed && styles.pressed]}
        onPress={() =>
          navigation.navigate("ExpenseDetails", {
            expenseId: expense.id,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`View expense: ${expenseName}`}
      >
        {/* Category icon */}
        <View
          style={[
            styles.expenseIcon,
            {
              backgroundColor: categoryStyle.background,
            },
          ]}
        >
          <Ionicons
            name={categoryStyle.icon}
            size={27}
            color={categoryStyle.color}
          />
        </View>

        {/* Expense information */}
        <View style={styles.expenseDetails}>
          <Text style={styles.expenseName} numberOfLines={1}>
            {expenseName}
          </Text>

          <Text style={styles.expenseLocation} numberOfLines={1}>
            {expense.category || "Other"}
          </Text>
        </View>

        {/* Expense amount */}
        <View style={styles.expenseAmounts}>
          <Text style={styles.expenseAmount}>
            {expense.currency === "CAD"
              ? `$${Number(expense.amount).toFixed(2)}`
              : `${Number(expense.amount).toFixed(2)} ${expense.currency}`}
          </Text>

          {expense.currency !== "CAD" && Number.isFinite(expense.amountCad) && (
            <Text style={styles.convertedAmount}>
              ≈ {expense.amountCad.toFixed(2)} CAD
            </Text>
          )}
        </View>

        <Ionicons
          name="chevron-forward"
          size={18}
          color={ui.muted}
          style={styles.expenseArrow}
        />
      </Pressable>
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
            <Text style={styles.sectionTitle}>{section.title}</Text>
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

const styles = StyleSheet.create({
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

  // Date section
  sectionTitle: {
    color: ui.muted,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 18,
    marginBottom: 4,
  },

  listContent: {
    paddingBottom: 24,
  },

  // Expense row
  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: ui.border,
  },

  expenseIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  expenseDetails: {
    flex: 1,
    marginRight: 8,
  },

  expenseName: {
    color: ui.text,
    fontSize: 17,
    fontWeight: "700",
  },

  expenseLocation: {
    color: ui.muted,
    fontSize: 14,
    marginTop: 5,
  },

  expenseAmounts: {
    alignItems: "flex-end",
    flexShrink: 1,
  },

  expenseAmount: {
    color: ui.text,
    fontSize: 17,
    fontWeight: "600",
    textAlign: "right",
  },

  convertedAmount: {
    color: ui.muted,
    fontSize: 12,
    marginTop: 4,
    textAlign: "right",
  },

  expenseArrow: {
    marginLeft: 10,
  },

  pressed: {
    opacity: 0.65,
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
