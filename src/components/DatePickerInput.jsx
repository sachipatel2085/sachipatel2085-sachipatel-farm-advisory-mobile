import React, { useMemo, useState } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useTheme } from "../context/ThemeContext";

const MONTHS = [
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

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function isValidISODate(value) {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
}

const pad2 = (n) => String(n).padStart(2, "0");

const toISO = (year, monthIndex, day) =>
  `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;

export default function DatePickerInput({
  label,
  value,
  onChange,
  placeholder = "YYYY-MM-DD",
  containerStyle,
  inputBg,
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const today = new Date();
  const todayISO = toISO(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const initialDate = isValidISODate(value)
    ? new Date(
        Number(value.slice(0, 4)),
        Number(value.slice(5, 7)) - 1,
        Number(value.slice(8, 10))
      )
    : today;

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const openCalendar = () => {
    const base = isValidISODate(value)
      ? new Date(
          Number(value.slice(0, 4)),
          Number(value.slice(5, 7)) - 1,
          Number(value.slice(8, 10))
        )
      : new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const showError = Boolean(value && value.trim().length > 0 && !isValidISODate(value));

  return (
    <View style={containerStyle}>
      {label ? (
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: inputBg || colors.bgSurface,
            borderColor: showError ? "#ef4444" : colors.border,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted || colors.textSecondary}
          maxLength={10}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.textInput, { color: colors.textPrimary }]}
        />
        <TouchableOpacity
          onPress={openCalendar}
          style={[
            styles.calBtn,
            { backgroundColor: colors.bgSurfaceSubtle },
          ]}
          accessibilityLabel="Open calendar"
        >
          <Calendar size={16} color={colors.brandLight} />
        </TouchableOpacity>
      </View>

      {showError ? (
        <Text style={styles.errorText}>Use valid YYYY-MM-DD format</Text>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.calCard,
              {
                backgroundColor: colors.bgSurface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.calTop}>
              <Text style={[styles.calHeading, { color: colors.textPrimary }]}>
                Select Date
              </Text>
              <View style={styles.calTopRight}>
                <TouchableOpacity
                  onPress={() => {
                    onChange(todayISO);
                    setOpen(false);
                  }}
                  style={[
                    styles.todayBtn,
                    { backgroundColor: colors.bgSurfaceSubtle },
                  ]}
                >
                  <Text
                    style={{
                      color: colors.brandLight,
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    Today
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setOpen(false)}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.monthNav}>
              <TouchableOpacity
                onPress={prevMonth}
                style={[
                  styles.navBtn,
                  { backgroundColor: colors.bgSurfaceSubtle },
                ]}
              >
                <ChevronLeft size={18} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={[styles.monthLabel, { color: colors.textPrimary }]}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <TouchableOpacity
                onPress={nextMonth}
                style={[
                  styles.navBtn,
                  { backgroundColor: colors.bgSurfaceSubtle },
                ]}
              >
                <ChevronRight size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((wd) => (
                <Text
                  key={wd}
                  style={[styles.weekCell, { color: colors.textSecondary }]}
                >
                  {wd}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((day, idx) => {
                if (!day) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const iso = toISO(viewYear, viewMonth, day);
                const isSelected = value?.trim() === iso;
                const isToday = iso === todayISO;
                return (
                  <TouchableOpacity
                    key={iso}
                    onPress={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    style={[
                      styles.dayCell,
                      isToday && {
                        borderWidth: 1,
                        borderColor: colors.brandLight,
                      },
                      isSelected && { backgroundColor: colors.brandLight },
                    ]}
                  >
                    <Text
                      style={{
                        color: isSelected ? "#101A0B" : colors.textPrimary,
                        fontWeight: isSelected || isToday ? "800" : "500",
                        fontSize: 13,
                      }}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: "600", marginBottom: 4 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 12,
    paddingRight: 6,
    minHeight: 44,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 9,
  },
  calBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: "#f87171",
    fontSize: 11,
    marginTop: 3,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  calCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  calTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  calHeading: { fontSize: 16, fontWeight: "700" },
  calTopRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  todayBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabel: { fontSize: 15, fontWeight: "700" },
  weekRow: { flexDirection: "row" },
  weekCell: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCell: {
    width: "14.2857%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
});
