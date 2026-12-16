import React, { useMemo, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

const DateTimePicker = ({ getDate, vehicle, bookedSlots = [] }) => {
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");

  const formatDate = (date) =>
    new Date(date).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

  const upcomingSlots = useMemo(() => {
    const now = Date.now();
    return (bookedSlots || [])
      .filter((slot) => new Date(slot.endDate).getTime() > now)
      .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
  }, [bookedSlots]);

  const handleStartDateChange = (date) => {
    setStartDate(date);
    setEndDate(null);
    setBooking(null);
    getDate(undefined);

    if (!date) {
      setError("");
      return;
    }

    const activeOverlap = upcomingSlots.find(
      (slot) =>
        new Date(slot.startDate) <= date && new Date(slot.endDate) > date
    );
    if (activeOverlap) {
      setError(
        `Vehicle is reserved until ${formatDate(
          activeOverlap.endDate
        )}. Please pick a start time after it returns.`
      );
    } else {
      setError("");
    }
  };

  const handleEndDateChange = (date) => {
    if (startDate && date) {
      const hoursDifference = (date - startDate) / (1000 * 60 * 60);

      if (hoursDifference < 2) {
        setEndDate(date);
        setError("The duration must be greater than 2 hours.");
        setBooking(null);
        getDate(undefined);
        return;
      }

      const conflictingSlot = upcomingSlots.find(
        (slot) =>
          new Date(slot.startDate) < date && new Date(slot.endDate) > startDate
      );

      if (conflictingSlot) {
        setEndDate(date);
        setError(
          `Overlaps an existing reservation (${formatDate(
            conflictingSlot.startDate
          )} – ${formatDate(
            conflictingSlot.endDate
          )}). Expected free after ${formatDate(conflictingSlot.endDate)}.`
        );
        setBooking(null);
        getDate(undefined);
        return;
      }

      setEndDate(date);
      setError("");

      const days = Math.floor(hoursDifference / 24);
      const hours = Math.floor(hoursDifference % 24);
      const min = Math.floor((hoursDifference % 1) * 60);

      const totalDays = Math.floor(hoursDifference / 24);
      const remainingHours = hoursDifference % 24;

      let cost = totalDays * (vehicle?.rentPerDay || 0);
      if (remainingHours > 0) {
        cost += Math.ceil(remainingHours) * (vehicle?.rentPerHour || 0);
      }

      let journeyTime = "";
      if (days > 0) journeyTime += `${days} days `;
      if (hours > 0) journeyTime += `${hours} hours `;
      if (min > 0) journeyTime += `${min} minutes`;

      journeyTime = journeyTime.trim();
      const bookingDetails = {
        cost: Number(cost.toFixed(2)),
        startDate,
        bookingDate: new Date(),
        endDate: date,
        journeyTime,
      };

      setBooking(bookingDetails);
      getDate(bookingDetails);
    } else {
      setError("Please select both start and end dates.");
      setBooking(null);
      getDate(undefined);
    }
  };

  const cellClass = "px-3 py-1.5 text-gray-900 dark:text-gray-100";
  const labelClass =
    "font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300";
  const rowClass = "border-y border-gray-400 dark:border-gray-500";
  const dividerClass = "border-r border-gray-400 dark:border-gray-500";
  const cls = "h-10 bg-gray-700 text-white rounded-md p-3 my-1 shadow-md";

  const maxStartDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const maxEndDate = startDate
    ? new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000)
    : maxStartDate;

  return (
    <div className="flex flex-col mb-5 md:mt-0 mt-1 gap-4 justify-center items-center bg-slate-100/80 py-5 px-3 dark:bg-gray-800/80 rounded-lg shadow-lg">
      <h2 className="text-center font-semibold text-xl border-b-4 border-cyan-400 pb-2">
        Select Rental Dates
      </h2>

      {upcomingSlots.length > 0 && (
        <div className="w-full max-w-[540px] rounded-md border border-amber-300 bg-amber-50/90 dark:bg-amber-950/30 dark:border-amber-700 p-3 text-xs md:text-sm">
          <p className="font-semibold text-amber-900 dark:text-amber-300 mb-1.5">
            Already Reserved Time Windows:
          </p>
          <ul className="space-y-1 text-amber-800 dark:text-amber-200">
            {upcomingSlots.map((slot, idx) => (
              <li key={slot._id || idx} className="flex flex-wrap justify-between gap-1">
                <span>
                  {formatDate(slot.startDate)} → {formatDate(slot.endDate)}
                </span>
                <span className="font-medium uppercase text-[11px] px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/60">
                  {slot.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-6 text-lg justify-center items-center mt-2">
        <span className="flex md:flex-col gap-2 justify-between w-full items-center">
          <label>Select Start Date</label>
          <DatePicker
            className={cls}
            selected={startDate}
            onChange={handleStartDateChange}
            showTimeSelect
            dateFormat="Pp"
            minDate={new Date()}
            maxDate={maxStartDate}
            placeholderText="Select Start Date"
          />
        </span>
        <span className="flex md:flex-col gap-2 justify-between w-full items-center">
          <label>Select End Date</label>
          <DatePicker
            className={cls}
            selected={endDate}
            onChange={handleEndDateChange}
            showTimeSelect
            dateFormat="Pp"
            minDate={startDate || new Date()}
            maxDate={maxEndDate}
            placeholderText="Select End Date"
            disabled={!startDate}
          />
        </span>
      </div>
      {error && <div className="text-red-500 text-sm text-center mt-1 px-2">{error}</div>}

      {booking && (
        <div className="mx-auto w-full max-w-[500px] my-4 p-2 py-4 bg-white dark:bg-gray-700 rounded-lg shadow-lg outline outline-1 dark:outline-0 outline-gray-300 dark:outline-gray-600">
          <h2 className="text-xl font-semibold mb-3 text-center text-gray-800 dark:text-gray-200">
            Booking Details
          </h2>
          <table className="min-w-full text-left table-fixed border-collapse">
            <tbody>
              <tr className={rowClass}>
                <td className={`${labelClass} ${cellClass} ${dividerClass}`}>
                  Total Cost
                </td>
                <td className={cellClass}>₹ {booking.cost}</td>
              </tr>
              <tr className={rowClass}>
                <td className={`${labelClass} ${cellClass} ${dividerClass}`}>
                  Start Date
                </td>
                <td className={cellClass}>{formatDate(booking.startDate)}</td>
              </tr>
              <tr className={rowClass}>
                <td className={`${labelClass} ${cellClass} ${dividerClass}`}>
                  End Date
                </td>
                <td className={cellClass}>{formatDate(booking.endDate)}</td>
              </tr>
              <tr className={rowClass}>
                <td className={`${labelClass} ${cellClass} ${dividerClass}`}>
                  Journey Time
                </td>
                <td className={cellClass}>{booking.journeyTime}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DateTimePicker;
