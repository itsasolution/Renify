const MIN_RENTAL_HOURS = 2;

/**
 * Authoritatively validates rental dates and computes rental cost and duration label
 * using the vehicle's stored rentPerDay and rentPerHour rates.
 */
function calculateRentalQuote(startDateInput, endDateInput, vehicle) {
    const start = new Date(startDateInput);
    const end = new Date(endDateInput);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return { error: 'Invalid start or end date.' };
    }

    const hoursDifference = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    if (hoursDifference < MIN_RENTAL_HOURS) {
        return { error: `Rental duration must be at least ${MIN_RENTAL_HOURS} hours.` };
    }

    const days = Math.floor(hoursDifference / 24);
    const remainingHours = hoursDifference % 24;
    const wholeHours = Math.floor(remainingHours);
    const minutes = Math.floor((hoursDifference % 1) * 60);

    const rentPerDay = Number(vehicle?.rentPerDay) || 0;
    const rentPerHour = Number(vehicle?.rentPerHour) || 0;

    let cost = days * rentPerDay;
    if (remainingHours > 0) {
        cost += Math.ceil(remainingHours) * rentPerHour;
    }

    const parts = [];
    if (days > 0) parts.push(`${days} days`);
    if (wholeHours > 0) parts.push(`${wholeHours} hours`);
    if (minutes > 0) parts.push(`${minutes} minutes`);

    return {
        startDate: start,
        endDate: end,
        cost: Number(cost.toFixed(2)),
        journeyTime: parts.join(' ').trim() || `${Math.round(hoursDifference)} hours`,
    };
}

module.exports = { MIN_RENTAL_HOURS, calculateRentalQuote };
