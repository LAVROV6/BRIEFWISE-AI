export interface ExampleBrief {
  label: string;
  title: string;
  content: string;
}

export const exampleBriefs: ExampleBrief[] = [
  {
    label: "Marketplace",
    title: "Campus Book Swap",
    content:
      "Students at our university spend too much on textbooks. We want a website where they can list used books, search for the ones they need, and arrange to swap or sell them on campus. It should feel safe, so only people with a university email can join. We'd like it ready for the start of next semester and it must work well on phones."
  },
  {
    label: "Booking app",
    title: "Neighbourhood Tool Library",
    content:
      "Residents want to lend and borrow tools such as drills, ladders and lawnmowers. Owners list their tools, borrowers request them for a date range, and the owner approves. We want reminders before the return date and some way to handle tools that come back damaged. Most people will use it on their phones."
  },
  {
    label: "Internal tool",
    title: "Clinic Appointment Reminders",
    content:
      "Our small dental clinic loses money when patients miss appointments. We need a system that sends patients a reminder by SMS or email a day before, lets them confirm or cancel, and shows reception staff a daily list of who has confirmed. It has to integrate with our existing booking spreadsheet and keep patient data private."
  }
];
