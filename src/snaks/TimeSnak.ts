import { TimeSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { TimeSnak as WikidataTimeSnak, CalendarModels } from '../types/wikidata';
import Snak from '../Snak';
import { PString } from '../types/strings';
import normalizeOutput from '../utils/normalizeOutput';

/**
 * The formatting is a bit weird because it is ISO 8601-like but with the following exceptions:
 * 1. You need to add a '+' in front of the date if it is after 0 AD and a '-' if it is before 0 AD.
 * 2. You can't be more precise than a day, so the time is always 00:00:00.
 *
 * So the date 30 January 2020 would be +2020-01-30T00:00:00Z.
 *
 * @see https://www.wikidata.org/wiki/Help:Dates
 *
 * @private
 * @param {number} year The year of the date.
 * @param {number} month The month of the date (1-12), so just the normal months.
 * @param {number} day The day of the date (1-31).
 * @returns {string} The date in the special Wikidata ISO format.
 * @example
 */
export function formatISOString(year: number, month: number, day: number): string {
    const yearString = year.toString();
    const monthString = month.toString().padStart(2, '0');
    const dayString = day.toString().padStart(2, '0');

    return `${year >= 0 ? '+' : ''}${yearString}-${monthString}-${dayString}T00:00:00Z`;
}

/**
 * Class for the TimeSnak.
 *
 * Most used property of this type is P1619 (date of official opening).
 *
 * @class
 */
export default class TimeSnak extends Snak {
    private _time: string | undefined;

    private _timezone: number | undefined;

    private _before: number | undefined;

    private _after: number | undefined;

    private _precision: number | undefined;

    private _calendarmodel: CalendarModels | undefined;

    datatype = 'time';

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *     const snak = new TimeSnak(json);
     */
    constructor(snak: WikidataTimeSnak) {
        super(snak, TimeSnakSchema);

        this._time = snak.datavalue?.value.time;
        this._timezone = snak.datavalue?.value.timezone;
        this._before = snak.datavalue?.value.before;
        this._after = snak.datavalue?.value.after;
        this._precision = snak.datavalue?.value.precision;
        this._calendarmodel = snak.datavalue?.value.calendarmodel;
    }

    /**
     * The date in the Wikidata format, such as `+2020-01-30T00:00:00Z`.
     *
     * @returns The time.
     */
    get time(): string | undefined {
        return this._time;
    }

    /**
     * @param value The new time. Setting it makes this a value snak.
     */
    set time(value: string | undefined) {
        this._time = value;
        this.markAsValue(value);
    }

    /**
     * The offset from UTC in minutes.
     *
     * @returns The timezone.
     */
    get timezone(): number | undefined {
        return this._timezone;
    }

    /**
     * @param value The new timezone. Setting it makes this a value snak.
     */
    set timezone(value: number | undefined) {
        this._timezone = value;
        this.markAsValue(value);
    }

    /**
     * How many units of the precision the date could be earlier.
     *
     * @returns The number of units.
     */
    get before(): number | undefined {
        return this._before;
    }

    /**
     * @param value The new number of units. Setting it makes this a value snak.
     */
    set before(value: number | undefined) {
        this._before = value;
        this.markAsValue(value);
    }

    /**
     * How many units of the precision the date could be later.
     *
     * @returns The number of units.
     */
    get after(): number | undefined {
        return this._after;
    }

    /**
     * @param value The new number of units. Setting it makes this a value snak.
     */
    set after(value: number | undefined) {
        this._after = value;
        this.markAsValue(value);
    }

    /**
     * The precision of the date, such as 9 for a year and 11 for a day.
     *
     * @returns The precision.
     */
    get precision(): number | undefined {
        return this._precision;
    }

    /**
     * @param value The new precision. Setting it makes this a value snak.
     */
    set precision(value: number | undefined) {
        this._precision = value;
        this.markAsValue(value);
    }

    /**
     * The URI of the calendar model.
     *
     * @returns The calendar model.
     */
    get calendarmodel(): CalendarModels | undefined {
        return this._calendarmodel;
    }

    /**
     * @param value The new calendar model. Setting it makes this a value snak.
     */
    set calendarmodel(value: CalendarModels | undefined) {
        this._calendarmodel = value;
        this.markAsValue(value);
    }

    /**
     *
     * @returns The snak as JSON.
     * @example
     *      const json = timeSnak.toJSON();
     */
    toJSON(): WikidataTimeSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: {
                    time: this.time,
                    timezone: this.timezone,
                    before: this.before,
                    after: this.after,
                    precision: this.precision,
                    calendarmodel: this.calendarmodel
                },
                type: 'time' as const
            } : undefined,
            datatype: this.datatype
        }) as WikidataTimeSnak;
    }

    /**
     * This function checks if two snaks are equal.
     *
     * @param other The other snak.
     * @returns True if the snaks are equal.
     * @example
     *   if (snak.equals(other)) {
     *     // do something
     *   }
     */
    equals(other: TimeSnak): boolean {
        return this.equalsWith(other, () => this.time === other.time
            && this.timezone === other.timezone
            && this.before === other.before
            && this.after === other.after
            && this.precision === other.precision
            && this.calendarmodel === other.calendarmodel);
    }

    /**
     * Dates only, so add all of the date (year, month, day).
     *
     * @param property The property of the snak in 'P-form'.
     * @param year The year of the date.
     * @param month The month of the date (1-12), so just the normal months.
     * @param day The day of the date (1-31).
     * @param calendarModel The calendar model for the snak.
     * @returns The TimeSnak.
     * @example
     *    const snak = TimeSnak.fromDate('P1619', 2020, 1, 30, 'http://www.wikidata.org/entity/Q1985727');
     */
    // Wikidata calendar model URIs use http:// by convention (entity identifiers, not network protocols)
     
    static fromDate(property: PString, year: number, month: number, day: number, calendarModel: CalendarModels = 'http://www.wikidata.org/entity/Q1985727'): TimeSnak {
        const isoString = formatISOString(year, month, day);
        return new TimeSnak({
            snaktype: 'value',
            property,
            datavalue: {
                value: {
                    time: isoString,
                    timezone: 0,
                    before: 0,
                    after: 0,
                    precision: 11,
                    calendarmodel: calendarModel
                },
                type: 'time'
            },
            datatype: 'time'
        });
    }

    /**
     * Create a TimeSnak from a Date object.
     *
     * WARNING: JS Dates are horrible and you should not use them. Use a library like moment.js instead.
     * When using it normally you should be fine, but anything before 1970 will be wrong.
     * Also, timezones are not supported, so you need to use UTC which conflicts with Wikidata that assumes that all dates are in the local timezone.
     *
     * @param property The property of the snak in 'P-form'.
     * @param date The Date object.
     * @param calendarModel The calendar model for the snak.
     * @returns The TimeSnak.
     * @example
     *    const snak = TimeSnak.fromDateObject('P1619', new Date(), 'http://www.wikidata.org/entity/Q1985727');
     */
    static fromDateObject(property: PString, date: Date, calendarModel: CalendarModels = 'http://www.wikidata.org/entity/Q1985727'): TimeSnak {
        return TimeSnak.fromDate(property, date.getFullYear(), date.getMonth() + 1, date.getDate(), calendarModel);
    }
}
