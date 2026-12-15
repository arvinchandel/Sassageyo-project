function switchTab(tabId) {
    // Remove active class from all tabs and content
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');

        // Reset stat bars in corps section
        if(section.id === 'corps') {
            section.querySelectorAll('.stat-fill').forEach(bar => {
                bar.style.width = '0%';
            });
        }
    });

    // Add active class to clicked tab and target content
    event.currentTarget.classList.add('active');
    const targetSection = document.getElementById(tabId);
    targetSection.classList.add('active');

    // Trigger animations if corps tab is opened
    if (tabId === 'corps') {
        setTimeout(() => {
            targetSection.querySelectorAll('.stat-fill').forEach(bar => {
                bar.style.width = bar.getAttribute('data-width');
            });
        }, 100); 
    }
}
