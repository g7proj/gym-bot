import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import CalendarView from './CalendarView';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('CalendarView', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  const sampleDays = [
    {
      date: '2026-05-20',
      items: [
        {
          idLesson: 101,
          idService: 10,
          date: '2026-05-20',
          startTime: '18:00',
          endTime: '19:00',
          service: 'PILATES',
          category: 'CORSI FIT',
          availablePlaces: 4,
          isUserPresent: false,
          waitingListPosition: 0,
        },
        {
          idLesson: 102,
          idService: 11,
          date: '2026-05-20',
          startTime: '19:00',
          endTime: '20:00',
          service: 'YOGA',
          category: 'CORSI FIT',
          availablePlaces: 0,
          isUserPresent: false,
          waitingListPosition: 0,
        },
        {
          idLesson: 103,
          idService: 12,
          date: '2026-05-20',
          startTime: '20:00',
          endTime: '21:00',
          service: 'SPINNING',
          category: 'CORSI FIT',
          availablePlaces: 6,
          isUserPresent: false,
          waitingListPosition: 0,
        },
      ],
    },
  ];

  const sampleMyBookings = [
    {
      bookingId: 9001,
      idLesson: 101,
      date: '2026-05-20',
      startTime: '18:00',
      endTime: '19:00',
      service: 'PILATES',
      isUserPresent: true,
      waitingListPosition: 0,
    },
    {
      bookingId: 9002,
      idLesson: 102,
      date: '2026-05-20',
      startTime: '19:00',
      endTime: '20:00',
      service: 'YOGA',
      isUserPresent: false,
      waitingListPosition: 2,
    },
  ];

  test('does not overflow 31-day end month into the following month', () => {
    act(() => {
      root.render(
        <CalendarView
          days={sampleDays}
          meta={{ startDate: '2026-05-01', endDate: '2026-05-31' }}
          myBookings={[]}
          selectedDate="2026-05-20"
          onSelectDate={vi.fn()}
          onRefresh={vi.fn()}
          onBook={vi.fn()}
          onCancel={vi.fn()}
        />,
      );
    });

    expect(container.textContent).toContain('May 2026');
    expect(container.textContent).not.toContain('Jun 2026');
  });

  test('merges myBookings, displays waitlist/booked badges, and filters My bookings', () => {
    const onSelectDate = vi.fn();
    const onBook = vi.fn();
    const onCancel = vi.fn();

    act(() => {
      root.render(
        <CalendarView
          days={sampleDays}
          meta={{ startDate: '2026-05-01', endDate: '2026-05-31' }}
          myBookings={sampleMyBookings}
          selectedDate="2026-05-20"
          onSelectDate={onSelectDate}
          onRefresh={vi.fn()}
          onBook={onBook}
          onCancel={onCancel}
        />,
      );
    });

    expect(container.textContent).toContain('PILATES');
    expect(container.textContent).toContain('WL #2');
    expect(container.textContent).toContain('SPINNING');

    // Switch filter to "My bookings" -> unbooked SPINNING class should be hidden.
    const myBookingsFilterBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'My bookings',
    );
    act(() => {
      myBookingsFilterBtn.click();
    });

    expect(container.textContent).toContain('PILATES');
    expect(container.textContent).toContain('YOGA');
    expect(container.textContent).not.toContain('SPINNING');

    // Clicking a calendar day button calls onSelectDate with YYYY-MM-DD.
    const day15Button = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent.trim() === '15',
    );
    act(() => {
      day15Button.click();
    });
    expect(onSelectDate).toHaveBeenCalledWith('2026-05-15');
  });

  test('does not leak booking status onto a canceled earlier week sharing the same recurring idLesson', () => {
    const recurringDays = [
      {
        date: '2026-05-14',
        items: [
          {
            idLesson: 101,
            idService: 10,
            date: '2026-05-14',
            startTime: '18:00',
            endTime: '19:00',
            service: 'PILATES',
            category: 'CORSI FIT',
            availablePlaces: 5,
            // Even if calendar still carried stale isUserPresent=true, myBookings is authoritative:
            isUserPresent: true,
            waitingListPosition: 0,
          },
        ],
      },
      {
        date: '2026-05-21',
        items: [
          {
            idLesson: 101,
            idService: 10,
            date: '2026-05-21',
            startTime: '18:00',
            endTime: '19:00',
            service: 'PILATES',
            category: 'CORSI FIT',
            availablePlaces: 3,
            isUserPresent: true,
            waitingListPosition: 0,
          },
        ],
      },
    ];

    // Only 2026-05-21 remains booked in myBookings; 2026-05-14 was canceled.
    const bookingsAfterCancel = [
      {
        bookingId: 9999,
        idLesson: 101,
        date: '2026-05-21',
        startTime: '18:00',
        endTime: '19:00',
        service: 'PILATES',
        isUserPresent: true,
        waitingListPosition: 0,
      },
    ];

    act(() => {
      root.render(
        <CalendarView
          days={recurringDays}
          meta={{ startDate: '2026-05-01', endDate: '2026-05-31' }}
          myBookings={bookingsAfterCancel}
          selectedDate="2026-05-14"
          onSelectDate={vi.fn()}
          onRefresh={vi.fn()}
          onBook={vi.fn()}
          onCancel={vi.fn()}
        />,
      );
    });

    // Selected canceled day (2026-05-14) should show Book, not Cancel, and disappear in "My bookings".
    const buttonsAll = Array.from(container.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttonsAll).toContain('Book');
    expect(buttonsAll).not.toContain('Cancel');

    const myBookingsFilterBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'My bookings',
    );
    act(() => {
      myBookingsFilterBtn.click();
    });

    expect(container.textContent).toContain('No courses available.');
  });

  test('renders one month grid at a time and switches months cleanly', () => {
    const onSelectDate = vi.fn();

    act(() => {
      root.render(
        <CalendarView
          days={sampleDays}
          meta={{ startDate: '2026-05-20', endDate: '2026-06-08' }}
          myBookings={[]}
          selectedDate="2026-05-20"
          onSelectDate={onSelectDate}
          onRefresh={vi.fn()}
          onBook={vi.fn()}
          onCancel={vi.fn()}
        />,
      );
    });

    // Active month starts at 2026-05-20, so day "1" (from June) is not rendered yet.
    const day1Before = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent.trim() === '1',
    );
    expect(day1Before).toBeUndefined();

    const nextMonthBtn = container.querySelector('button[aria-label="Next month"]');
    expect(nextMonthBtn).not.toBeNull();
    act(() => {
      nextMonthBtn.click();
    });

    const day1After = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent.trim() === '1',
    );
    expect(day1After).toBeDefined();
    act(() => {
      day1After.click();
    });
    expect(onSelectDate).toHaveBeenCalledWith('2026-06-01');
  });

  test('shows how many people are waiting when a lesson is full', () => {
    const fullDays = [
      {
        date: '2026-05-20',
        items: [
          { idLesson: 601, idService: 10, date: '2026-05-20', startTime: '18:00', endTime: '19:00', service: 'PILATES', availablePlaces: -3, isUserPresent: false, waitingListPosition: 0 },
          { idLesson: 602, idService: 11, date: '2026-05-20', startTime: '19:00', endTime: '20:00', service: 'YOGA', availablePlaces: 0, isUserPresent: false, waitingListPosition: 0 },
        ],
      },
    ];

    act(() => {
      root.render(
        <CalendarView
          days={fullDays}
          meta={{ startDate: '2026-05-01', endDate: '2026-05-31' }}
          myBookings={[]}
          selectedDate="2026-05-20"
          onSelectDate={vi.fn()}
          onRefresh={vi.fn()}
          onBook={vi.fn()}
          onCancel={vi.fn()}
        />,
      );
    });

    expect(container.textContent).toContain('Full · 3 waiting');
    expect(container.textContent).toContain('Full');
    expect(container.textContent.match(/waiting/g)).toHaveLength(1);
  });

  test('renders disabled Closed button when lesson has isLocked = 1', () => {
    const onBook = vi.fn();
    const lockedDays = [
      {
        date: '2026-05-20',
        items: [
          {
            idLesson: 501,
            idService: 10,
            date: '2026-05-20',
            startTime: '09:00',
            endTime: '10:00',
            service: 'MORNING STRETCH',
            availablePlaces: 5,
            isLocked: 1,
            isUserPresent: false,
            waitingListPosition: 0,
          },
        ],
      },
    ];

    act(() => {
      root.render(
        <CalendarView
          days={lockedDays}
          meta={{ startDate: '2026-05-01', endDate: '2026-05-31' }}
          myBookings={[]}
          selectedDate="2026-05-20"
          onSelectDate={vi.fn()}
          onRefresh={vi.fn()}
          onBook={onBook}
          onCancel={vi.fn()}
        />,
      );
    });

    const closedBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent.trim() === 'Closed',
    );
    expect(closedBtn).toBeDefined();
    expect(closedBtn.disabled).toBe(true);
    expect(
      Array.from(container.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Book'),
    ).toBeUndefined();
  });
});
