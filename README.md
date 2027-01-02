# OpportunityNest website

Live at https://opportunitynestglobal.github.io

## Add an opportunity
1. Open https://opportunitynestglobal.github.io/add/ (bookmark it, it isn't in the menu).
2. Fill in the form and press **Publish on GitHub**.
3. Press the green **Commit changes** button. It goes live after a minute or two.

Anyone can open the form, but only someone signed in with write access to this repository can publish.

## Edit or delete
Use the links at the bottom of the same page. If a deadline is extended, change the `deadline` date and commit: the opportunity moves back to Open by itself.

## Blog
1. Open https://opportunitynestglobal.github.io/blog/write/ (bookmark it, it isn't in the menu).
2. Write the post, press **Publish on GitHub**, then **Commit changes**.

Only publish a success story if it is true and the person agreed.

## Sample documents (the Samples tab)
1. Open https://opportunitynestglobal.github.io/samples/manage/ (bookmark it, it isn't in the menu).
2. Add your files, choose a password and press **Lock the documents**.
3. Press **Open the GitHub page**, drag in the downloaded `.locked` file and press **Commit changes**.

The newest `.locked` file in `assets/vault` is the one visitors see. Never upload an ordinary PDF or Word file to GitHub: this repository is public.
To change the password, make a new `.locked` file with a new password. Old versions stay in the history of this repository and still open with the old password.

## Deadlines
Nothing to do. From the day after the deadline, an opportunity is listed under Closed instead of Open. Each visitor's browser works this out from the date.

## Social links
Edit `_config.yml`. Put the full address between the quotes after `youtube:`, `facebook:` or `whatsapp:`.

## Copyright
© 2026 OpportunityNest. All rights reserved. This is not open source: see [LICENSE](LICENSE).
