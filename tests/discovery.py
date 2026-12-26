"""Offline checks for cross-screen constraints, theme, language, voice fallback and restaurant menus."""
from flow import load, launch, sync_playwright


def check(browser, width, height):
    page = load(browser, width, height, True)
    page.set_default_timeout(9000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    find = page.locator
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    click = lambda name: button(name).first.click()

    find('.quick-start button').first.click()
    click('Chat settings')
    find('.k-menu button').filter(has_text='Ordering theme').click()
    assert find('html').get_attribute('data-tw-theme') == 'day'
    find('.k-menu button').filter(has_text='Ordering theme').click()
    find('.k-menu button').filter(has_text='Chat language').click()
    click('Close panel')
    click('Voice ordering')
    click('Use sample request')
    assert find('dialog textarea').input_value()
    find('dialog textarea').fill('Peanuts aur doodh nahi')
    click('Bhejo')
    tags = find('.flow-tags').inner_text()
    assert 'Milk' in tags and 'Peanuts' in tags, tags
    click('Chat settings')
    find('.k-menu button').filter(has_text='Explore restaurants').click()
    page.wait_for_url('**#discover')
    listings = find('#explore button.group')
    listings.first.wait_for()
    assert listings.count() == 7
    click('Vegan only')
    assert listings.count() == 3
    find('button[aria-controls=explore-filters]').click()
    for i, value in enumerate(['Healthy', '200', '4.8', '30']):
        find('#explore-filters select').nth(i).select_option(value)
    assert listings.count() == 1
    listings.first.click()
    click('Details for Chana Crunch Bowl')
    assert 'Vegan' in find('dialog[open]').inner_text()
    click('Close dish details')
    assert button('Add Chana Crunch Bowl to cart').is_enabled()
    click('All restaurants')
    click('Clear all')
    find('#explore input[type=search]').fill('masala dosa')
    listings.first.click()
    assert button('Add Masala Dosa to cart').is_disabled()
    click('Details for Masala Dosa')
    assert 'Allergen conflict' in find('dialog[open]').inner_text()
    assert find('dialog[open] button').last.is_disabled()
    click('Close dish details')
    click('All restaurants')
    find('#explore input[type=search]').fill('Curry After Dark')
    listings.first.click()
    assert button('Add Smoky Butter Paneer to cart').is_disabled()
    assert 'Restaurant closed' in find('#explore').inner_text()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    print('PASS', width, 'voice fallback, Hinglish, theme, discovery filters, details, exclusions, closed kitchen')
    page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = launch(p)
        for w, h in [(390, 844), (1440, 900)]:
            check(browser, w, h)
        browser.close()
