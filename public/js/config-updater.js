
// Configuration updates
async function updateConfig(key) {
    const input = document.getElementById(key);
    if (!input) return;

    const value = input.value.trim();
    if (!value) {
        alert('Please enter a value');
        return;
    }

    try {
        const btn = input.nextElementSibling;
        const originalText = btn.textContent;
        btn.textContent = 'Saving...';
        btn.disabled = true;

        const response = await fetch('/api/config', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ key, value })
        });

        const data = await response.json();

        if (response.ok) {
            btn.textContent = 'Saved!';
            setTimeout(() => {
                btn.textContent = originalText;
                btn.disabled = false;
            }, 2000);

            // Refresh status to show cleared errors
            if (key === 'oddsApiKey' || key === 'kalshiEmail' || key === 'kalshiPassword') {
                fetchStatus();
                // Also refresh status again after short delay to allow server to process
                setTimeout(fetchStatus, 2000);
            }
        } else {
            alert('Error: ' + (data.error || 'Failed to update configuration'));
            btn.textContent = originalText;
            btn.disabled = false;
        }
    } catch (error) {
        console.error('Error updating config:', error);
        alert('Failed to connect to server');
        const btn = input.nextElementSibling;
        if (btn) {
            btn.textContent = 'Save';
            btn.disabled = false;
        }
    }
}

// Make global for HTML onclick handlers
window.updateConfig = updateConfig;
