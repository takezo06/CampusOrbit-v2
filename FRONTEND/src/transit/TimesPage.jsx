import { USUAL_TIMES_DAYS } from '@shared/rules';
import { formatHour } from '@/lib/time';
import Page from '@/ui/Page';
import { useTransit } from './useTransit';
import { useUsualTimes } from './useUsualTimes';

export default function TimesPage() {
  const { stops } = useTransit();
  const usualTimes = useUsualTimes();
  const hoursAt = (stop) => usualTimes.filter(({ stopId }) => stopId === stop.id).map(({ hour }) => formatHour(hour));

  return (
    <Page
      title="Usual times"
      intro={`When students usually see a jeep at each stop, from the last ${USUAL_TIMES_DAYS} days of reports. Not an official schedule.`}
    >
      {usualTimes.length === 0 ? (
        <p className="orbit-card text-muted">Usual times will appear after a few days of reports.</p>
      ) : (
        <ul className="orbit-list">
          {stops.filter((stop) => hoursAt(stop).length > 0).map((stop) => (
            <li key={stop.id} className="orbit-row flex flex-col gap-2">
              <h2 className="orbit-h3">{stop.name}</h2>
              <ul className="flex list-none flex-wrap gap-2 p-0">
                {hoursAt(stop).map((hour) => <li key={hour} className="orbit-badge">{hour}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
