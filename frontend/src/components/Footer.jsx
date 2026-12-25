import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-wine-dark text-sand border-t-2 border-sand/20 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-heading text-3xl sm:text-4xl uppercase tracking-tighter text-sand">
              EVENTILION
            </h2>
            <p className="text-sand/80 text-sm mt-2 max-w-md font-medium">
              Discover events, book venues and manage everything in one place.
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold uppercase tracking-wider text-sand/80">
            <Link to="/" className="hover:text-sand hover:underline underline-offset-4">Home</Link>
            <Link to="/events" className="hover:text-sand hover:underline underline-offset-4">Events</Link>
            <Link to="/venues" className="hover:text-sand hover:underline underline-offset-4">Venues</Link>
          </nav>
        </div>

        <div className="pt-6 mt-8 border-t border-sand/15 text-xs text-sand/60">
          <p>© {currentYear} Eventilion. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
