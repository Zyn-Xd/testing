# Shoot days and travel

What happens around the day itself: getting there, being there, the hours worked and what's left afterwards. Code is in `lib/platform/shoots`. It sits on top of bookings and never keeps a second copy of what they hold.

## Hours models send (`sent-hours.ts`)

A model or guardian sends the start, finish and break for a day of their confirmed or done jobs, from that day until 90 days later. They wait in `sent_hours` and count for nothing until someone with `write` agrees.

- Agreeing calls `saveHours` in `lib/platform/bookings/timesheet.ts`, so every rule about hours holds and the booking's history says who did it.
- The row is `saving` for that moment, so two people can't both agree. A trigger makes it `agreed` when the line is written, in the same batch. Another one refuses to replace hours that were already there. If saving fails it goes back to `waiting`, and one left halfway can be answered again after a minute.
- Sending a day again replaces what was waiting and gets a new id, so an answer to the old one is refused.
- A model sees the times the agency has for them, but not the agency's note on the line.

## On the day (`on-the-day.ts`, `steps.ts`)

"I'm on my way", "I'm here" and "I've finished", each once for a model and a day, and never backwards. Models can undo their last tap for 10 minutes. People with `write` can note it for someone who phones, at another time if they say when, and can take the last one off. That goes in the booking's history.

Nobody's location is asked for or kept. "Here" means they said so. Someone is late when the booking's call time has passed today and they haven't said they're there. A day can have a call time and place of its own (see `bookings.md`).

Until 6 in the morning, a model still sees last night's shoot if they said "here" and haven't finished. "I've finished" then counts for the day it began. A time earlier than "here" shows as the next morning.

## Travel (`journeys.ts`, `travel-list.ts`)

All journeys and stays for up to 62 days, leaving out cancelled bookings. References are only read for people with `write`. The warnings use nothing but what's written down:

- Two journeys overlap when one starts before the other gets in. Lines without a time, stays, and cars kept for more than a day aren't compared.
- A journey is late when it leaves before the call time of the first day and gets in after it.
- Someone on confirmed work has no travel when others on it do, or when the location doesn't mention the city on the model's page. The second is a hint, and the words say what it's based on.

## Itinerary (`itinerary.ts`, `itinerary-lines.ts`)

One confirmed or done job for one model: the call sheet's details and their own travel in time order. It leaves out the names of others on the job, their travel, staff notes and contact details nobody chose to show. Calendar times have no zone, so a phone shows them as the ticket does.

## Wrapping up (`wrap-up.ts`)

Shows on a booking after its last day: hours, an invoice, the last day of use, files, and whether it's marked as done. Money lines need `money`. An invoice for overtime alone doesn't count as billing the job.

## Tables

`sent_hours` (0141, with two triggers on `job_hours`) and `shoot_marks` (0142).

## Pages and API

| Page | API |
| --- | --- |
| `/studio/<org>/bookings/hours` | `PUT /api/studio/<org>/bookings/sent-hours/<id>` (`answer`, `reply`) |
| `/studio/<org>/bookings/today` | `POST /bookings/today`, `DELETE /bookings/today/<mark>` |
| `/studio/<org>/bookings/travel` | `GET /bookings/travel/export` |
| `/me/<model>/hours` | `POST /api/studio/me/<model>/hours`, `DELETE /hours/<id>` |
| `/me/<model>/day` | `POST /day`, `DELETE /day/<mark>` |
| `/me/<model>/work/<job>` | `GET /work/<job>/calendar` |

## Not done

- A shoot that ends after 6 in the morning, or where nobody said "here", has to be finished by the agency, on the day before.
- Someone who comes after midnight for a late call time doesn't show as late.
- Nobody is told by email or phone when someone is late. The page looks again every minute while it's open.
- Time zones of journeys aren't kept, so how long a flight takes can't be worked out, and two journeys either side of a zone change are compared by the clock.
- A journey taken off a booking stays in a calendar that already has the file. Opening a new file moves the others.
