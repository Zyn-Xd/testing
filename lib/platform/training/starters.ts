import type { NewGuide } from "./content";

/* Guides an agency can start from. They're added as drafts, and are meant to be changed to fit how the agency works. */

const starters = {
  casting: {
    title: "Your first casting",
    summary: "What happens at a casting, how to get ready, and what to do afterwards.",
    lessons: [
      {
        title: "What a casting is",
        blocks: [
          { kind: "words", body: "A casting is a short meeting where a client sees several models before choosing who to book. It can be in a studio, an office or on a video call. Some last only a few minutes, so a quick one isn’t a bad sign." },
          { kind: "words", body: "You’ll usually give your name, show your pictures, and have a few photos taken. They may ask you to walk, try something on over your clothes or in a private changing space, or say a few words to a camera." },
          { kind: "tip", body: "Not being picked is normal, and it happens to everyone who does this job. A client is often looking for something very particular that has nothing to do with how well you did." },
        ],
        questions: [
          { ask: "Your casting lasted three minutes. What does that tell you?", why: "Clients often see a lot of people in one day, so many castings are short.", answers: [{ body: "They didn’t like me", why: "You can’t tell that from the time it took." }, { body: "Nothing much, many castings are short", right: true }, { body: "I should go back in and ask for longer", why: "Someone else will be waiting. If you forgot something important, tell your agency." }] },
        ],
      },
      {
        title: "Getting ready",
        blocks: [
          { kind: "words", body: "Look up the details the day before, not on the way. If something is missing or doesn’t make sense, ask us. No question is too small." },
          { kind: "checklist", body: "I know the address, the time and the name of the client\nI’ve planned my journey, with time to spare\nI know who is coming with me, if I need someone\nMy phone is charged\nMy portfolio or comp cards are packed, if I was asked to bring them\nI have simple clothes that fit well, unless the brief says something else" },
          { kind: "tip", body: "If you’re going to be late, tell us straight away. We can often let the client know, but only if we hear from you." },
        ],
        questions: [],
      },
      {
        title: "In the room",
        blocks: [
          { kind: "list", body: "Say hello, and say your name clearly\nListen to what they ask for, and ask again if you didn’t catch it\nBe yourself, a chat is part of it\nBe kind to everyone, from the front desk to the other models\nSay thank you before you go" },
          { kind: "heading", body: "If something doesn’t feel right" },
          { kind: "words", body: "You can say no to anything you weren’t told about or don’t feel comfortable with, and you can leave. Call us as soon as you’re out. You won’t be in trouble for it." },
        ],
        questions: [
          { ask: "Which of these are fine to do at a casting?", several: true, why: "Asking and saying no are both part of being professional.", answers: [{ body: "Ask them to repeat what they want", right: true }, { body: "Say no to something you weren’t told about", right: true }, { body: "Agree to a job or a price on the spot", why: "Bookings and prices go through your agency. Say you’ll pass it on." }, { body: "Leave if you feel unsafe", right: true }] },
        ],
      },
      {
        title: "Afterwards",
        blocks: [
          { kind: "words", body: "Tell us how it went: what they asked you to do, and anything they said about dates. If they gave you papers to sign, don’t sign them there. Send them to us first." },
          { kind: "words", body: "Then let it go and get on with your day. If you’re wanted for the job, we’ll tell you. If you’d like to know how you did, ask us, and we’ll pass on what we hear." },
        ],
        questions: [],
      },
    ],
  },
  portfolio: {
    title: "Looking after your portfolio",
    summary: "Choosing pictures, keeping them up to date, and using them safely.",
    lessons: [
      {
        title: "What goes in",
        blocks: [
          { kind: "words", body: "A portfolio shows a client what you can do. A few strong pictures say more than a lot of similar ones." },
          { kind: "list", body: "A clear picture of your face\nA full-length picture\nPictures that differ from each other, in mood, light or clothes\nWork you’d be happy to do again" },
          { kind: "tip", body: "It’s hard to judge pictures of yourself. We’re here to help choose, so send us the ones you’re not sure about too." },
        ],
        questions: [],
      },
      {
        title: "Digitals",
        blocks: [
          { kind: "words", body: "Digitals are plain, unedited pictures that show how you look today. Clients use them to check that the person who arrives is the person they chose." },
          { kind: "list", body: "Daylight, facing a window\nA plain wall behind you\nSimple clothes in one colour\nNo filters, and little or no make-up\nFront, side and back, and one close to your face" },
          { kind: "words", body: "Send new ones after a change such as a haircut, a new hair colour or a tattoo. Talk to us before a big change if you can, as there may be a booking that depends on it. It’s your hair and your body, so the choice stays yours." },
        ],
        questions: [
          { ask: "You’ve had your hair cut short. What should you do about your digitals?", why: "Clients rely on digitals to show how you look now.", answers: [{ body: "Nothing, the old ones look nicer" }, { body: "Take new ones and send them to your agency", right: true }, { body: "Edit the old ones", why: "Digitals shouldn’t be edited, or they stop being useful." }] },
        ],
      },
      {
        title: "Using your pictures",
        blocks: [
          { kind: "words", body: "A picture usually has other people’s work in it: the photographer, the stylist, the make-up artist. What each of you may do with it depends on what was agreed. Ask us before you post pictures from a job, because the client may not have shown them yet." },
          { kind: "tip", body: "When you may post, name the people who made it with you. It’s fair, and they remember it." },
          { kind: "words", body: "Think before you post something that shows where you live, where you go to school, or where you are right now. You can always share a place after you’ve left it." },
        ],
        questions: [],
      },
    ],
  },
  bag: {
    title: "What to bring to a shoot",
    summary: "A packing list, and a few habits that make the day easier.",
    lessons: [
      {
        title: "Pack your bag",
        blocks: [
          { kind: "words", body: "Look at your call sheet first. If the client asks for something particular, that comes before anything on this list." },
          { kind: "checklist", body: "The call sheet, saved so it opens without a signal\nIdentity document, if we asked you to bring it\nPlain underwear in a colour close to your skin, and a black set\nComfortable shoes, and the shoes you were asked for\nA dressing gown or loose layer to wear between shots\nA hairbrush and a hair tie\nAnything you need for your skin or your health\nWater and something to eat that you like\nA phone charger\nSomething to do while you wait" },
          { kind: "tip", body: "Put your name on things that are easy to lose, and leave anything precious at home." },
        ],
        questions: [],
      },
      {
        title: "Arriving ready",
        blocks: [
          { kind: "list", body: "Come with clean hair and a clean face, unless the call sheet says otherwise\nWear loose clothes on the way, as tight ones leave marks on the skin\nAim to be there a little before your call time\nTell the team about allergies or sore skin before anyone starts on you" },
          { kind: "words", body: "Eat and drink as you normally would. Shoots can be long, and you’ll do your best work when you’ve had food and rest. If there’s nothing there you can eat, say so." },
        ],
        questions: [
          { ask: "When is the right time to mention that a make-up product makes your skin sore?", why: "The team can only choose something else if they know. They’ll be glad you said it.", answers: [{ body: "Before they start", right: true }, { body: "After the shoot, so nobody is held up", why: "By then it’s too late to choose something else." }, { body: "Only if they ask" }] },
        ],
      },
    ],
  },
  callsheet: {
    title: "Reading a call sheet",
    summary: "Where to find the time, the place and the plan for a job.",
    lessons: [
      {
        title: "What’s on it",
        blocks: [
          { kind: "words", body: "A call sheet is the plan for one job. Yours is on the Work page once a booking is confirmed. An option isn’t confirmed yet: it means a client has asked you to keep the days free." },
          { kind: "list", body: "Call time: when you should be there and ready to start, not when to leave home\nPlace: the address, and sometimes which door or floor\nSchedule: what happens when\nTravel: trains, flights or cars that are booked for you\nNotes: what to bring, or how to arrive" },
          { kind: "tip", body: "Read it twice: once when it arrives, and again the evening before. Plans change, and the page always shows the latest one." },
        ],
        questions: [
          { ask: "Your call time is 8:00 and the journey takes an hour. When should you aim to arrive?", why: "The call time is when the day starts, so leave room for a late train.", answers: [{ body: "A little before 8:00", right: true }, { body: "At 9:00", why: "That’s an hour after everyone else has started." }, { body: "Any time in the morning" }] },
          { ask: "A job shows as an option. What does that mean?", why: "Keep the days free until we tell you it’s confirmed or let go.", answers: [{ body: "It’s going ahead" }, { body: "The client may still book you, so keep the days free", right: true }, { body: "You weren’t picked" }] },
        ],
      },
      {
        title: "When something isn’t clear",
        blocks: [
          { kind: "words", body: "Ask us about anything that’s missing or that worries you, such as who will be there, what you’ll wear, or how you’ll get home. It’s far easier to sort out before the day." },
          { kind: "checklist", body: "I know where to go and when\nI know how I’m getting there and back\nI know what I’ll be wearing, or that it will be decided there\nI know who to call if something goes wrong\nSomeone at home knows where I’ll be" },
          { kind: "words", body: "If you’re ill or something has happened at home, call us as early as you can. We’d rather know the night before than find out at the call time." },
        ],
        questions: [],
      },
    ],
  },
  travel: {
    title: "Travelling for work",
    summary: "Before you go, on the way, and while you’re away.",
    lessons: [
      {
        title: "Before you go",
        blocks: [
          { kind: "words", body: "Check your travel times on the Work page, and save your tickets on your phone and as a print-out. If you need a passport, a visa or a permit, start asking us about it early, because these can take a long time." },
          { kind: "checklist", body: "My passport or identity document is in date for the whole trip\nI have the papers I need for this country, checked with the agency\nI have my tickets and the address where I’m staying\nSomeone at home has the same details\nI know what is paid for me, and what I pay myself\nI have some money for things that go wrong\nI have enough of any medicine I take" },
          { kind: "tip", body: "Ask what is paid for before you travel. If a cost will come out of what you earn, you should know that first." },
        ],
        questions: [],
      },
      {
        title: "On the way and while you’re there",
        blocks: [
          { kind: "list", body: "Tell us when you’ve arrived\nKeep your passport with you or somewhere locked, and don’t hand it to anyone to keep for you\nUse the transport that was booked, or ask us before you change it\nKeep receipts if we agreed to pay you back\nStay in touch with home" },
          { kind: "words", body: "If you’re under 18, you shouldn’t be travelling for work without a plan for who looks after you. Make sure you and your parent or guardian know who that is, and have met or spoken to them." },
          { kind: "words", body: "If you miss a train, lose something or don’t like the place you’re staying, call us. In an emergency, call the emergency services where you are first. Save their number before you leave, as it isn’t the same everywhere." },
        ],
        questions: [
          { ask: "Someone on a job offers to keep your passport safe for you. What do you do?", why: "Your passport is yours. Showing it when it’s needed is fine, giving it away to be kept isn’t.", answers: [{ body: "Give it to them", why: "Without it you can’t leave when you want to." }, { body: "Say no thank you, keep it yourself, and tell your agency", right: true }, { body: "Give it to them if others did too" }] },
        ],
      },
    ],
  },
  safety: {
    title: "Staying safe, and saying no",
    summary: "What you can expect at work, and who to talk to when something isn’t right.",
    lessons: [
      {
        title: "What you can expect",
        blocks: [
          { kind: "words", body: "You should know before a job what you’ll be asked to do, what you’ll wear, who will be there and where it is. You should have a private place to change, breaks, and food and water on a long day." },
          { kind: "list", body: "Nobody should touch you without asking, even to fix your clothes\nNobody should take pictures while you change\nNobody should press you to drink alcohol or take anything\nNobody should ask you to keep a secret from your agency or your family" },
          { kind: "words", body: "If you’re under 18, your parent or guardian should know about every job, and an adult who is there to look after you should be close by." },
        ],
        questions: [],
      },
      {
        title: "It’s fine to say no",
        blocks: [
          { kind: "words", body: "You can say no before a job, in the middle of one, and to something you said yes to last time. You don’t need a reason, and you don’t need to be polite about it for longer than you want to." },
          { kind: "heading", body: "Words you can use" },
          { kind: "list", body: "“I’m not comfortable with that.”\n“That wasn’t agreed. Please speak to my agency.”\n“I need a break. I’m going to make a call.”\n“No.”" },
          { kind: "tip", body: "It can be hard to speak up when a room is full of people. Going to the toilet or saying you need to call home is a good way to get a moment on your own." },
        ],
        questions: [
          { ask: "You’re asked to wear something you don’t feel comfortable in, and it wasn’t mentioned before. Which of these are fine?", several: true, why: "All that matters is that you don’t do something you don’t want to. How you say it is up to you.", answers: [{ body: "Say no", right: true }, { body: "Ask for a break and call your agency", right: true }, { body: "Leave, if you don’t feel safe", right: true }, { body: "Do it, so nobody is annoyed", why: "Somebody being annoyed is never a good enough reason." }] },
        ],
      },
      {
        title: "Offers from strangers",
        blocks: [
          { kind: "words", body: "People may write to you with offers of work. Some are real, and some aren’t. Send them to us before you answer, even when they look exciting or come from a name you know." },
          { kind: "list", body: "Be careful if they want you to pay first\nBe careful if they want pictures of you undressed or in underwear\nBe careful if they want to meet alone, or somewhere private\nBe careful if it has to be decided today\nBe careful if they say not to tell your agency or your parents" },
          { kind: "words", body: "If you already sent something you wish you hadn’t, tell someone. It isn’t your fault, and it can be dealt with more easily with help." },
        ],
        questions: [
          { ask: "Someone writes: “We’d love to book you, but keep it between us for now.” What do you do?", why: "Real clients have no reason to hide from your agency.", answers: [{ body: "Keep quiet so you don’t lose the job" }, { body: "Show it to your agency or someone you trust", right: true }, { body: "Ask for more details first and tell someone later", why: "Tell someone first. You don’t have to work it out on your own." }] },
        ],
      },
      {
        title: "Who to talk to",
        blocks: [
          { kind: "words", body: "If something happened, or almost happened, or you just have a bad feeling about it, tell someone. You don’t have to be sure, and it doesn’t matter how long ago it was." },
          { kind: "list", body: "In danger right now: get to where other people are, and call the emergency services\nYour agency, at any time, about anything at work\nYour parent or guardian\nSomeone else you trust, such as a relative, a teacher or a friend’s parent" },
          { kind: "words", body: "If the first person you tell doesn’t help, tell another. If it’s about someone at the agency, you can go to someone outside it, including the police. Speaking up is always the right thing to do." },
          { kind: "checklist", body: "The agency’s number is saved in my phone\nI know the number of the emergency services where I live\nI’ve thought of one person I’d tell" },
        ],
        questions: [],
      },
    ],
  },
  yourself: {
    title: "Looking after yourself",
    summary: "Rest, time off, kind words, and asking for help.",
    lessons: [
      {
        title: "More than your job",
        blocks: [
          { kind: "words", body: "Modelling is something you do. It isn’t who you are, and it isn’t a measure of what you’re worth. Keep up with your friends, school or other work, and the things you like doing." },
          { kind: "list", body: "Put days off in your calendar here, so we don’t offer you for them\nGet a good night’s sleep before an early start\nEat proper meals, on working days too\nPlan something nice for after a long day" },
          { kind: "tip", body: "You never have to explain a day off. Mark it, and that’s enough." },
        ],
        questions: [],
      },
      {
        title: "When it’s a no",
        blocks: [
          { kind: "words", body: "You’ll hear no more often than yes, and so does everybody else in this work. It’s allowed to sting. It can help to talk about it with someone who has been there, and to plan something for the evening after a casting that you were hoping for." },
          { kind: "words", body: "If anyone at work says something unkind about how you look, tell us. That isn’t part of the job, and we want to know who we’re sending you to." },
          { kind: "heading", body: "Comments online" },
          { kind: "words", body: "You don’t have to read them, and you don’t have to answer. You can block people, turn comments off, or ask someone else to look after your messages for a while." },
        ],
        questions: [
          { ask: "Someone on a job makes an unkind remark about your body. What’s the best thing to do?", why: "We can only do something about it when we know.", answers: [{ body: "Keep it to yourself, it’s part of the job", why: "It isn’t." }, { body: "Tell your agency or someone you trust", right: true }, { body: "Try to change how you look", why: "You’re fine as you are. The remark was the problem." }] },
        ],
      },
      {
        title: "Asking for help",
        blocks: [
          { kind: "words", body: "If you’ve been feeling low, worried or worn out for a while, tell someone: a parent or guardian, a friend, your doctor, or us. You can take a break from work, for a day or for longer, and still come back." },
          { kind: "words", body: "If you feel you might hurt yourself, or you’re not safe, call the emergency services or go to someone who can be with you now." },
          { kind: "tip", body: "You don’t need the right words. “I’m not doing very well” is enough to start with." },
        ],
        questions: [],
      },
    ],
  },
  money: {
    title: "Money basics",
    summary: "How fees, commission, invoices and statements work, and where to find yours.",
    lessons: [
      {
        title: "From the fee to your share",
        blocks: [
          { kind: "words", body: "The client pays a fee for your work. The agency keeps a part of it, called commission, for finding and running the job. The rest is your share." },
          { kind: "words", body: "An example with easy numbers: if a fee were 100 and the commission were 20 in every 100, the agency would keep 20 and your share would be 80. Your own percentage is in your agreement with us. Ask if you’re not sure what it is." },
          { kind: "list", body: "Fee: what the client pays for your work\nCommission: the agency’s part of it\nYour share: what is left, and what you earned\nInvoice: the bill we send to the client" },
        ],
        questions: [
          { ask: "If a fee were 200 and the commission 20 in every 100, what would your share be?", why: "20 in every 100 of 200 is 40. That leaves 160.", answers: [{ body: "200" }, { body: "180", why: "20 in every 100 comes to 40 here, because there are two hundreds." }, { body: "160", right: true }] },
        ],
      },
      {
        title: "When you get paid",
        blocks: [
          { kind: "words", body: "After a job, we send the client an invoice. Your share counts as earned from the day the invoice is issued. That isn’t always the day the money reaches you: ask us when you can expect it." },
          { kind: "words", body: "If the agency shows pay in your account, there’s a Pay page with your statement. It lists each piece of work with its fee, the commission and your share, what has been paid to you, and what is still to come. You can download it as a spreadsheet." },
          { kind: "tip", body: "Look through your statement now and then. If a job is missing or a number looks wrong, ask. Mistakes happen, and they’re easier to put right early." },
        ],
        questions: [],
      },
      {
        title: "Costs and advances",
        blocks: [
          { kind: "words", body: "Sometimes the agency pays for something first, such as test pictures or a flat, and takes it off your share later. An advance is money you get before it’s earned, and it comes off your share too. Both show on your statement." },
          { kind: "words", body: "Before you agree, ask how much it is, what it’s for, and when it will be taken off. You can say you’d like to think about it, or to talk it over with someone at home first." },
          { kind: "words", body: "If you paid for something the agency said it would pay back, send it from the Costs page with a picture of the receipt." },
          { kind: "checklist", body: "I know the percentage in my agreement\nI know where to find my statement, or who to ask for it\nI keep my receipts\nI know who to ask about tax where I live" },
        ],
        questions: [
          { ask: "The agency offers to pay for new pictures. What’s a good thing to ask?", several: true, why: "It’s your money in the end, so all of these are fair questions.", answers: [{ body: "How much will it cost?", right: true }, { body: "Will it come off my share?", right: true }, { body: "When will it be taken off?", right: true }, { body: "Nothing, it would be rude", why: "It isn’t rude at all. We’d rather you asked." }] },
        ],
      },
    ],
  },
} as const satisfies Record<string, Readable<NewGuide>>;
type Readable<T> = { readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? readonly Readable<U>[] : Readable<T[K]> };

export type StarterKey = keyof typeof starters;
export const starterKeys = Object.keys(starters) as StarterKey[];
/** A copy, so nothing can change the original. */
export const starterGuide = (key: StarterKey) => structuredClone(starters[key]) as unknown as NewGuide;
export const starterList = starterKeys.map((key) => ({ key, title: starters[key].title as string, summary: starters[key].summary as string, lessons: starters[key].lessons.length }));
