/**
 * Plain texts to begin from. They are a starting point for a lawyer to check, not legal advice, and the screens say so
 * wherever one is used. They leave out anything that depends on the country, such as which law applies.
 */
export type Starter = { key: string; name: string; about: string; body: string };

export const starterNote = "This began as one of our starting texts. It isn’t legal advice. Ask a lawyer to check it, and change it to fit your work, before anyone signs.";

export const starters: Starter[] = [
  {
    key: "model_release",
    name: "Model release",
    about: "The model lets the client use pictures from a job.",
    body: `This release is between **{model_name}** (the model) and **{client_name}** (the client).

## The job

- Job: {job_title}
- First day: {job_starts}
- Last day: {job_ends}

## What the client may do

The model agrees that the client may use the pictures and video made on this job in these ways only:

- Where: {places_used}
- For what: {ways_used}
- For how long: {time_used}

Any other use needs the model's written agreement first.

## What the client may not do

1. Use the pictures in a way that is unlawful, or that makes false or offensive claims about the model.
2. Sell the pictures, or pass them to another business, unless this release says so.
3. Use the pictures to make a digital copy of the model, or to train software that makes pictures, unless the model has agreed to it in writing.

## The model's details

The client keeps the model's personal details private and uses them only for this job.

## Age

The model confirms that they are 18 or over. If they are under 18, a parent or guardian must sign too.`,
  },
  {
    key: "booking_confirmation",
    name: "Booking confirmation",
    about: "The days, the work and the fee for one booking.",
    body: `**{agency_name}** confirms this booking of **{model_name}** by **{client_name}**.

## The booking

- Job: {job_title}
- First day: {job_starts}
- Last day: {job_ends}
- Place: {place}
- Start and finish times: {hours}

## The fee

- Fee for the model: {model_fee}
- What the fee covers: {what_is_covered}
- Extra time is charged at: {overtime_rate}
- Travel and other costs: {who_pays_costs}
- When it is paid: {payment_date}

## How the pictures may be used

{ways_used}

Any other use has to be agreed, and may cost more.

## On the day

1. The client provides a safe place to work, somewhere private to change, and reasonable breaks.
2. The client tells {agency_name} before the day about nudity, stunts, animals, or changes to hair. Nothing like this happens unless the model has agreed to it.
3. The model arrives on time and ready to work.

## If plans change

If the client cancels, this is what is owed: {cancellation_terms}

If the model can't work because of illness or an emergency, {agency_name} tells the client as soon as it can.`,
  },
  {
    key: "agency_agreement",
    name: "Agency agreement outline",
    about: "The main points between an agency and a model. An outline to build on.",
    body: `This agreement is between **{agency_name}** (the agency) and **{model_name}** (the model).

## What the agency does

1. Looks for suitable work for the model and passes on offers promptly.
2. Agrees bookings only after the model has said yes to them.
3. Tells the model what each client is paying and what is taken off.
4. Pays the model what they are owed. This is done within: {payment_time}

## What the model does

1. Tells the agency when they can and can't work.
2. Arrives on time and ready for the bookings they have accepted.
3. Tells the agency about anything that changes the work they can do.

## Where and how

- Kind of work covered: {kind_of_work}
- Places covered: {places_covered}
- Whether the model may work with other agencies: {other_agencies}

## Money

- The agency's commission: {commission}
- Costs the agency may take off, and only with the model's agreement: {agreed_costs}

## How long it lasts

- It starts on: {start_date}
- It ends on: {contract_end}
- Notice either side must give to end it early: {notice_time}

Bookings already accepted are still carried out and paid for after this agreement ends.

## Pictures and details

The agency may show the model's pictures and measurements to clients to find work. It stops doing this when the agreement ends. It keeps the model's personal details private.`,
  },
  {
    key: "confidentiality",
    name: "Confidentiality",
    about: "Keeping a job secret until it is announced.",
    body: `This agreement is between **{client_name}** (the client) and **{model_name}** (the model).

## What is private

The model may learn things about this job that aren't public yet, such as products, designs, dates, places and the names of other people involved.

- Job: {job_title}

## What the model agrees

1. Not to share private information, or post pictures of the job, until the client has made it public or has said in writing that it's fine.
2. To take care of anything the client lends or sends.
3. To tell the client soon if something gets out by mistake.

## What isn't covered

- Information that is already public, or that the model already knew.
- Anything the law says must be shared.
- Talking to a lawyer, a doctor, a union or the model's agency.
- Reporting a crime, unsafe work, harassment or discrimination.

## How long it lasts

This agreement ends on: {contract_end}`,
  },
];
