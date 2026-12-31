// Everything about the business lives here. Change this file to reuse the site for a real client.
window.SITE = {
  name: "rinsewell",
  email: "mugurederek11@gmail.com",   // bookings go here
  whatsapp: "254187254449",                        // e.g. "254700000000" (country code, no +). When set, bookings open in WhatsApp instead.
  currency: "KSh",
  washes: [
    { id: "quick",  name: "Quick rinse",    price: 500,  mins: 15, what: "Outside rinse, wheels and a hand dry." },
    { id: "foam",   name: "Foam and shine", price: 1200, mins: 40, what: "Thick foam soak, full rinse, glass, tyres and a gloss finish." },
    { id: "detail", name: "Full detail",    price: 4500, mins: 180, what: "Everything in Foam and shine, plus seats, carpets, dash and boot." }
  ],
  chosen: "foam",
  open: { from: 8, to: 18, closed: [0] },   // hours of the day; closed days, 0 = Sunday
  hours: "Monday to Saturday, 8 am to 6 pm",
  demo: true,
  maker: { name: "Derek Muriuki", email: "mugurederek11@gmail.com" }
};
