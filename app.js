/* ==========================================
   APPLICATION LOGIC - CHAMPIONS PIURA
   ========================================== */

document.addEventListener('DOMContentLoaded', () => {
    // 1. CURSOR GLOW EFFECT
    const cursorGlow = document.getElementById('cursorGlow');
    document.addEventListener('mousemove', (e) => {
        cursorGlow.style.left = `${e.clientX}px`;
        cursorGlow.style.top = `${e.clientY}px`;
    });

    // 2. HEADER SCROLL EFFECT
    const header = document.querySelector('.main-header');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });

    // 3. MOBILE MENU TOGGLE
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const navMenu = document.getElementById('navMenu');
    mobileMenuBtn.addEventListener('click', () => {
        navMenu.classList.toggle('active');
        const icon = mobileMenuBtn.querySelector('i');
        if (navMenu.classList.contains('active')) {
            icon.className = 'fa-solid fa-xmark';
        } else {
            icon.className = 'fa-solid fa-bars';
        }
    });

    // Close mobile menu on nav link click
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('active');
            mobileMenuBtn.querySelector('i').className = 'fa-solid fa-bars';
        });
    });

    // 4. SCROLL SPY FOR NAVIGATION HIGHLIGHT
    const sections = document.querySelectorAll('section');
    const navLinks = document.querySelectorAll('.nav-link');

    window.addEventListener('scroll', () => {
        let currentSection = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.clientHeight;
            if (window.scrollY >= (sectionTop - 150)) {
                currentSection = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${currentSection}`) {
                link.classList.add('active');
            }
        });
    });

    // 5. LEAFLET MAP INITIALIZATION (PIURA)
    // Coords exactas del Complejo Deportivo Champions, Piura
    const mapCoords = [-5.175306, -80.664778];
    const map = L.map('championsMap', {
        scrollWheelZoom: false
    }).setView(mapCoords, 16);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Custom Blue & White Marker Icon
    const customIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="background-color: #1d4ed8; color: white; width: 40px; height: 40px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 15px rgba(29, 78, 216, 0.6);"><i class="fa-solid fa-trophy" style="font-size: 1.1rem;"></i></div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
    });

    L.marker(mapCoords, { icon: customIcon }).addTo(map)
        .bindPopup(`
            <div style="font-family: 'Outfit', sans-serif; text-align: center; padding: 6px;">
                <h4 style="color: #1d4ed8; margin-bottom: 4px; font-weight: 800;">CHAMPIONS</h4>
                <p style="margin: 0; font-size: 0.8rem; color: #555;">Complejo Deportivo Premium</p>
                <a href="https://www.google.com/maps/place//@-5.1753056,-80.6673527,17z/data=!4m6!1m5!3m4!2zNcKwMTAnMzEuMSJTIDgwwrAzOSc1My4yIlc!8m2!3d-5.175306!4d-80.664778?hl=es" target="_blank" style="display: inline-block; margin-top: 8px; font-size: 0.75rem; color: #1d4ed8; text-decoration: none; font-weight: bold;">Ver en Google Maps</a>
            </div>
        `)
        .openPopup();

    // ==================================================
    // 6. CALENDAR & AVAILABILITY STATE ENGINE
    // ==================================================
    let calendarDate = new Date(); // Current date tracked by calendar view
    let activeCalendarDay = null;  // Date object of the selected day on calendar
    let selectedSlotInfo = null;   // Active selected slot `{ court, dateString, time, price }`

    const courtsMeta = {
        cancha1: { name: 'Cancha Sintética 1', priceDay: 60, priceNight: 80 },
        cancha2: { name: 'Cancha Sintética 2', priceDay: 60, priceNight: 80 },
        cancha3: { name: 'Cancha Sintética 3', priceDay: 60, priceNight: 80 }
    };

    const daysContainer = document.getElementById('calendarDays');
    const monthYearTitle = document.getElementById('calendarMonthYear');
    const slotsGrid = document.getElementById('slotsGrid');
    const selectedDateTitle = document.getElementById('selectedDateTitle');
    const calCanchaSelect = document.getElementById('calCanchaSelect');
    const btnQuickReserve = document.getElementById('btnQuickReserve');

    const monthsSpanish = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];

    // Seed Random Booked Slots generator based on Date + Court to make it deterministic but feel realistic
    function getSeededRandom(seedString) {
        let hash = 0;
        for (let i = 0; i < seedString.length; i++) {
            hash = seedString.charCodeAt(i) + ((hash << 5) - hash);
        }
        return Math.abs(Math.sin(hash)) * 1000 % 1;
    }

    // Check if slot is occupied
    function isSlotBooked(court, dateStr, time) {
        // First check in user local storage bookings
        const userBookings = JSON.parse(localStorage.getItem('champions_bookings') || '[]');
        const isUserBooked = userBookings.some(b => b.court === court && b.date === dateStr && b.time === time);
        if (isUserBooked) return true;

        // Otherwise generate seeded mock booked hours (Pico: 9pm-1am son las horas más concurridas)
        const hour = parseInt(time.split(':')[0]);
        const isPeakHour = hour >= 21 || hour <= 1;
        const seed = `${court}-${dateStr}-${time}`;
        const randomVal = getSeededRandom(seed);

        if (isPeakHour) {
            return randomVal > 0.3; // 70% chance of being busy
        } else {
            return randomVal > 0.75; // 25% chance of being busy
        }
    }

    // Render Calendar GUI Grid
    function renderCalendar() {
        daysContainer.innerHTML = '';
        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();

        // Month title
        monthYearTitle.textContent = `${monthsSpanish[month]} ${year}`;

        const firstDayIndex = new Date(year, month, 1).getDay();
        const lastDay = new Date(year, month + 1, 0).getDate();

        // Previous month padding days
        const prevLastDay = new Date(year, month, 0).getDate();
        for (let i = firstDayIndex; i > 0; i--) {
            const dayDiv = document.createElement('div');
            dayDiv.classList.add('calendar-day', 'disabled');
            dayDiv.textContent = prevLastDay - i + 1;
            daysContainer.appendChild(dayDiv);
        }

        // Active Month Days
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let day = 1; day <= lastDay; day++) {
            const dayDiv = document.createElement('div');
            dayDiv.classList.add('calendar-day');
            dayDiv.textContent = day;

            const currentDateOfLoop = new Date(year, month, day);
            
            // Disable past dates
            if (currentDateOfLoop < today) {
                dayDiv.classList.add('disabled');
            } else {
                // Check if this matches active selected day
                if (activeCalendarDay && 
                    activeCalendarDay.getDate() === day && 
                    activeCalendarDay.getMonth() === month && 
                    activeCalendarDay.getFullYear() === year) {
                    dayDiv.classList.add('active');
                }

                dayDiv.addEventListener('click', () => {
                    document.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('active'));
                    dayDiv.classList.add('active');
                    activeCalendarDay = currentDateOfLoop;
                    renderTimeSlots(calCanchaSelect.value, activeCalendarDay);
                });
            }

            daysContainer.appendChild(dayDiv);
        }
    }

    // Format Date to Spanish Readable
    function formatDateSpanish(date) {
        const daysOfWeek = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        return `${daysOfWeek[date.getDay()]} ${date.getDate()} de ${monthsSpanish[date.getMonth()]}`;
    }

    // Convert Date to YYYY-MM-DD local format
    function getLocalDateString(date) {
        const offset = date.getTimezoneOffset();
        const localDate = new Date(date.getTime() - (offset * 60 * 1000));
        return localDate.toISOString().split('T')[0];
    }

    // Render time slots in calendar sidebar
    function renderTimeSlots(court, date) {
        slotsGrid.innerHTML = '';
        btnQuickReserve.disabled = true;
        selectedSlotInfo = null;

        if (!date) {
            slotsGrid.innerHTML = `<p class="placeholder-text">Por favor, selecciona una fecha primero.</p>`;
            return;
        }

        selectedDateTitle.textContent = formatDateSpanish(date);
        const dateStr = getLocalDateString(date);

        // Horario de atención: 7:00 PM a 3:30 AM
        const hourSlots = [19, 20, 21, 22, 23, 0, 1, 2, 3];
        for (const hour of hourSlots) {
            const timeStr = `${hour.toString().padStart(2, '0')}:00`;
            const isBooked = isSlotBooked(court, dateStr, timeStr);

            const slotBtn = document.createElement('button');
            slotBtn.classList.add('time-slot-btn');

            // Pricing: S/60 noche (7pm–11pm) | S/80 madrugada (12am–3am)
            const isLateNight = hour < 19; // horas 0-3 (después de medianoche)
            const price = isLateNight ? courtsMeta[court].priceNight : courtsMeta[court].priceDay;

            slotBtn.innerHTML = `
                <span class="slot-time">${timeStr}</span>
                <span class="slot-price">S/ ${price}</span>
                <span class="slot-status-text">${isBooked ? 'Ocupado' : 'Disponible'}</span>
            `;

            if (isBooked) {
                slotBtn.classList.add('busy');
                slotBtn.disabled = true;
            } else {
                slotBtn.addEventListener('click', () => {
                    document.querySelectorAll('.time-slot-btn').forEach(b => b.classList.remove('selected'));
                    slotBtn.classList.add('selected');
                    
                    selectedSlotInfo = {
                        court: court,
                        courtName: courtsMeta[court].name,
                        dateString: dateStr,
                        dateSpanish: formatDateSpanish(date),
                        time: timeStr,
                        price: price
                    };
                    btnQuickReserve.disabled = false;
                });
            }

            slotsGrid.appendChild(slotBtn);
        }
    }

    // Set Initial Active Calendar Day (Today)
    activeCalendarDay = new Date();
    renderCalendar();
    renderTimeSlots(calCanchaSelect.value, activeCalendarDay);

    // Month navigation listeners
    document.getElementById('prevMonthBtn').addEventListener('click', () => {
        calendarDate.setMonth(calendarDate.getMonth() - 1);
        renderCalendar();
    });

    document.getElementById('nextMonthBtn').addEventListener('click', () => {
        calendarDate.setMonth(calendarDate.getMonth() + 1);
        renderCalendar();
    });

    // Court select change listener
    calCanchaSelect.addEventListener('change', () => {
        renderTimeSlots(calCanchaSelect.value, activeCalendarDay);
    });

    // Quick reserve routing to Booking Wizard
    btnQuickReserve.addEventListener('click', () => {
        if (!selectedSlotInfo) return;

        // Auto select correct option in dropdown
        const selectEl = document.getElementById('bookingCanchaSelect');
        if (selectEl) selectEl.value = selectedSlotInfo.court;

        // Set Wizard values
        bookingDateInput.value = selectedSlotInfo.dateString;
        
        // Open Step 1 of wizard (Fecha/Hora/Cancha)
        goToStep(1);
        
        // Load booking slots
        loadBookingSlots(selectedSlotInfo.court, selectedSlotInfo.dateString, selectedSlotInfo.time);

        // Smooth scroll down to Booking form
        document.getElementById('reservar').scrollIntoView({ behavior: 'smooth' });
    });


    // ==================================================
    // 7. BOOKING WIZARD SYSTEM
    // ==================================================
    let activeStep = 1;
    let wizardSelectedSlot = null; // `{ time, price, date, court }`

    const wizardPanes = document.querySelectorAll('.wizard-pane');
    const wizardSteps = document.querySelectorAll('.wizard-step');
    const bookingForm = document.getElementById('bookingForm');
    const bookingDateInput = document.getElementById('bookingDateInput');
    const bookingSlotsGrid = document.getElementById('bookingSlotsGrid');
    const btnGotoStep2 = document.getElementById('btnGotoStep2');
    const receiptCard = document.getElementById('receiptCard');

    // Date Input Setup (Set min to today)
    const todayStr = getLocalDateString(new Date());
    bookingDateInput.min = todayStr;
    bookingDateInput.value = todayStr;

    // Load available slots inside the booking wizard
    function loadBookingSlots(court, dateStr, autoSelectTime = null) {
        bookingSlotsGrid.innerHTML = '';
        btnGotoStep2.disabled = true;
        wizardSelectedSlot = null;

        if (!dateStr) {
            bookingSlotsGrid.innerHTML = `<p class="placeholder-text">Por favor, selecciona una fecha primero.</p>`;
            return;
        }

        const dateObj = new Date(dateStr + 'T00:00:00'); // Ensure local zone parse

        // Horario de atención: 7:00 PM a 3:30 AM
        const hourSlots = [19, 20, 21, 22, 23, 0, 1, 2, 3];
        for (const hour of hourSlots) {
            const timeStr = `${hour.toString().padStart(2, '0')}:00`;
            const isBooked = isSlotBooked(court, dateStr, timeStr);

            // Pricing: S/60 noche (7pm–11pm) | S/80 madrugada (12am–3am)
            const isLateNight = hour < 19; // horas 0-3 (después de medianoche)
            const price = isLateNight ? courtsMeta[court].priceNight : courtsMeta[court].priceDay;

            const slotBtn = document.createElement('button');
            slotBtn.type = 'button';
            slotBtn.classList.add('time-slot-btn');

            slotBtn.innerHTML = `
                <span class="slot-time">${timeStr}</span>
                <span class="slot-price">S/ ${price}</span>
                <span class="slot-status-text">${isBooked ? 'Ocupado' : 'Disponible'}</span>
            `;

            if (isBooked) {
                slotBtn.classList.add('busy');
                slotBtn.disabled = true;
            } else {
                if (autoSelectTime === timeStr) {
                    slotBtn.classList.add('selected');
                    wizardSelectedSlot = { court, dateStr, dateSpanish: formatDateSpanish(dateObj), time: timeStr, price };
                    btnGotoStep2.disabled = false;
                }

                slotBtn.addEventListener('click', () => {
                    bookingSlotsGrid.querySelectorAll('.time-slot-btn').forEach(b => b.classList.remove('selected'));
                    slotBtn.classList.add('selected');
                    wizardSelectedSlot = { court, dateStr, dateSpanish: formatDateSpanish(dateObj), time: timeStr, price };
                    btnGotoStep2.disabled = false;
                });
            }

            bookingSlotsGrid.appendChild(slotBtn);
        }
    }

    // Listeners for step inputs
    const bookingCanchaSelect = document.getElementById('bookingCanchaSelect');

    bookingCanchaSelect.addEventListener('change', () => {
        if (bookingDateInput.value) {
            loadBookingSlots(bookingCanchaSelect.value, bookingDateInput.value);
        }
    });

    bookingDateInput.addEventListener('change', () => {
        loadBookingSlots(bookingCanchaSelect.value, bookingDateInput.value);
        updateShortcutButtons();
    });

    // Shortcuts for date
    const btnToday = document.getElementById('btnToday');
    const btnTomorrow = document.getElementById('btnTomorrow');

    function updateShortcutButtons() {
        btnToday.classList.remove('active');
        btnTomorrow.classList.remove('active');
        
        const currentSelected = bookingDateInput.value;
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowStr = getLocalDateString(tomorrow);

        if (currentSelected === todayStr) {
            btnToday.classList.add('active');
        } else if (currentSelected === tomorrowStr) {
            btnTomorrow.classList.add('active');
        }
    }

    btnToday.addEventListener('click', () => {
        bookingDateInput.value = todayStr;
        bookingDateInput.dispatchEvent(new Event('change'));
    });

    btnTomorrow.addEventListener('click', () => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        bookingDateInput.value = getLocalDateString(tomorrow);
        bookingDateInput.dispatchEvent(new Event('change'));
    });

    updateShortcutButtons();

    // Wizard Navigation core function
    function goToStep(stepNum) {
        activeStep = stepNum;

        // Update steps indicators classes
        wizardSteps.forEach(step => {
            const stepId = parseInt(step.getAttribute('data-step'));
            step.classList.remove('active', 'completed');
            if (stepId < activeStep) {
                step.classList.add('completed');
            } else if (stepId === activeStep) {
                step.classList.add('active');
            }
        });

        // Update Panes Visibility
        wizardPanes.forEach(pane => {
            pane.classList.remove('active');
        });
        document.getElementById(`pane${activeStep}`).classList.add('active');

        // Compile Summary on step 3
        if (activeStep === 3) {
            compileSummary();
        }
    }

    // Wizard navigation buttons listeners
    document.querySelectorAll('.btn-next').forEach(btn => {
        btn.addEventListener('click', () => {
            // Validation per step
            if (activeStep === 1) {
                if (wizardSelectedSlot) {
                    goToStep(2);
                }
            } else if (activeStep === 2) {
                const name = document.getElementById('clientName').value.trim();
                const phone = document.getElementById('clientPhone').value.trim();
                const email = document.getElementById('clientEmail').value.trim();

                if (name && phone && email) {
                    goToStep(3);
                } else {
                    alert('Por favor, completa los campos requeridos (*)');
                }
            }
        });
    });

    document.querySelectorAll('.btn-prev').forEach(btn => {
        btn.addEventListener('click', () => {
            goToStep(activeStep - 1);
        });
    });

    // Step indicators clicks (Only to previous steps or completed ones)
    wizardSteps.forEach(step => {
        step.addEventListener('click', () => {
            const targetStep = parseInt(step.getAttribute('data-step'));
            if (targetStep < activeStep) {
                goToStep(targetStep);
            }
        });
    });

    // Compile values into step 4 Summary
    function compileSummary() {
        const clientNameVal = document.getElementById('clientName').value;
        const clientPhoneVal = document.getElementById('clientPhone').value;

        document.getElementById('summaryCancha').textContent = courtsMeta[wizardSelectedSlot.court].name;
        document.getElementById('summaryFecha').textContent = wizardSelectedSlot.dateSpanish;
        document.getElementById('summaryHora').textContent = `${wizardSelectedSlot.time} (1 hora)`;
        document.getElementById('summaryCliente').textContent = clientNameVal;
        document.getElementById('summaryCelular').textContent = clientPhoneVal;
        document.getElementById('summaryTotal').textContent = `S/ ${wizardSelectedSlot.price}.00`;
    }

    // Submit Reservation
    bookingForm.addEventListener('submit', (e) => {
        e.preventDefault();

        // 1. Generate unique booking code
        const ticketCode = 'CH-' + Math.floor(1000 + Math.random() * 9000);
        
        // 2. Prepare Booking Object
        const newBooking = {
            id: ticketCode,
            court: wizardSelectedSlot.court,
            courtName: courtsMeta[wizardSelectedSlot.court].name,
            date: wizardSelectedSlot.dateStr,
            dateSpanish: wizardSelectedSlot.dateSpanish,
            time: wizardSelectedSlot.time,
            price: wizardSelectedSlot.price,
            clientName: document.getElementById('clientName').value.trim(),
            clientPhone: document.getElementById('clientPhone').value.trim(),
            clientEmail: document.getElementById('clientEmail').value.trim(),
            notes: document.getElementById('bookingNotes').value.trim(),
            timestamp: new Date().getTime()
        };

        // 3. Save to LocalStorage
        const currentBookings = JSON.parse(localStorage.getItem('champions_bookings') || '[]');
        currentBookings.push(newBooking);
        localStorage.setItem('champions_bookings', JSON.stringify(currentBookings));

        // 4. Update Badge & Lists
        updateReservationsList();

        // 5. Populate Ticket values
        document.getElementById('ticketCode').textContent = `#${newBooking.id}`;
        document.getElementById('ticketCancha').textContent = newBooking.courtName;
        document.getElementById('ticketDate').textContent = newBooking.dateSpanish;
        document.getElementById('ticketTime').textContent = `${newBooking.time} (1h)`;
        document.getElementById('ticketClient').textContent = newBooking.clientName;

        // 6. Reveal Ticket panel and Hide Form
        bookingForm.style.display = 'none';
        receiptCard.style.display = 'block';

        // 7. Refresh Calendar slots views
        renderTimeSlots(calCanchaSelect.value, activeCalendarDay);
    });

    // Global reset booking wizard
    window.resetBookingFlow = function() {
        bookingForm.style.display = 'block';
        receiptCard.style.display = 'none';
        
        // Clear forms
        document.getElementById('clientName').value = '';
        document.getElementById('clientPhone').value = '';
        document.getElementById('clientEmail').value = '';
        document.getElementById('bookingNotes').value = '';
        
        // Reset Date
        bookingDateInput.value = todayStr;
        
        // Load default court slots
        const activeCourt = document.getElementById('bookingCanchaSelect').value;
        loadBookingSlots(activeCourt, todayStr);
        updateShortcutButtons();
        
        // Back to step 1
        goToStep(1);
    };

    // Quick direct choice from Canchas card buttons
    window.selectCanchaForm = function(courtCode) {
        const selectEl = document.getElementById('bookingCanchaSelect');
        if (selectEl) selectEl.value = courtCode;

        bookingDateInput.value = todayStr;
        loadBookingSlots(courtCode, todayStr);
        updateShortcutButtons();
        goToStep(1);
        
        document.getElementById('reservar').scrollIntoView({ behavior: 'smooth' });
    };


    // ==================================================
    // 8. "MIS RESERVAS" LOCAL STORAGE VIEW
    // ==================================================
    const noReservationsDiv = document.getElementById('noReservations');
    const reservationsListDiv = document.getElementById('reservationsList');
    const reserveBadge = document.getElementById('reserveBadge');

    function updateReservationsList() {
        const bookings = JSON.parse(localStorage.getItem('champions_bookings') || '[]');
        
        // Update badge count
        reserveBadge.textContent = bookings.length;
        if (bookings.length > 0) {
            reserveBadge.style.display = 'inline-block';
        } else {
            reserveBadge.style.display = 'none';
        }

        // Check if empty
        if (bookings.length === 0) {
            noReservationsDiv.style.display = 'flex';
            reservationsListDiv.style.display = 'none';
            return;
        }

        noReservationsDiv.style.display = 'none';
        reservationsListDiv.style.display = 'grid';
        reservationsListDiv.innerHTML = '';

        // Sort by timestamp desc
        bookings.sort((a, b) => b.timestamp - a.timestamp);

        bookings.forEach(booking => {
            const card = document.createElement('div');
            card.className = 'reservation-item';

            card.innerHTML = `
                <div class="res-header">
                    <h4>${booking.courtName}</h4>
                    <span class="res-code">#${booking.id}</span>
                </div>
                <div class="res-detail-row">
                    <i class="fa-regular fa-calendar"></i>
                    <span>${booking.dateSpanish}</span>
                </div>
                <div class="res-detail-row">
                    <i class="fa-regular fa-clock"></i>
                    <span>${booking.time} (1 hora)</span>
                </div>
                <div class="res-detail-row">
                    <i class="fa-regular fa-user"></i>
                    <span>Titular: ${booking.clientName}</span>
                </div>
                <div class="res-footer">
                    <span class="res-price">S/ ${booking.price}.00</span>
                    <button class="btn-cancel-reservation" onclick="cancelReservation('${booking.id}')">
                        Cancelar Reserva
                    </button>
                </div>
            `;

            reservationsListDiv.appendChild(card);
        });
    }

    // Cancel reservation handler
    window.cancelReservation = function(bookingId) {
        if (confirm('¿Estás seguro de que deseas cancelar esta reserva? No tiene costo.')) {
            let bookings = JSON.parse(localStorage.getItem('champions_bookings') || '[]');
            bookings = bookings.filter(b => b.id !== bookingId);
            localStorage.setItem('champions_bookings', JSON.stringify(bookings));
            
            // Refresh
            updateReservationsList();
            renderTimeSlots(calCanchaSelect.value, activeCalendarDay);
            
            // Reload wizard step 2 just in case
            const activeCourt = document.getElementById('bookingCanchaSelect').value;
            loadBookingSlots(activeCourt, bookingDateInput.value);
        }
    };

    // Load initial reservations list
    updateReservationsList();


    // ==================================================
    // 9. SCROLL REVEAL ANIMATIONS
    // ==================================================
    const reveals = document.querySelectorAll('.reveal, .cancha-card, .section-header');
    
    // Add reveal class to cards/headers dynamically for scroll loading
    reveals.forEach(el => el.classList.add('reveal'));

    function checkReveal() {
        const windowHeight = window.innerHeight;
        const revealPoint = 150;

        reveals.forEach(reveal => {
            const revealTop = reveal.getBoundingClientRect().top;
            if (revealTop < windowHeight - revealPoint) {
                reveal.classList.add('active');
            }
        });
    }

    window.addEventListener('scroll', checkReveal);
    // Initial check
    checkReveal();
});
