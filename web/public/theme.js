// Before the first paint, so that the page never fades in from the other theme.
const theme = localStorage.getItem('tutti-mail.theme');
if (theme) document.documentElement.dataset.theme = theme;
