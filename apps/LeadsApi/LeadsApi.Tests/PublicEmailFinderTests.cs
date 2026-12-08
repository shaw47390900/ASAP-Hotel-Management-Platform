using LeadsApi.Services;
using Xunit;

namespace LeadsApi.Tests;

public class PublicEmailFinderTests
{
    [Fact]
    public void Extracts_mailto_and_ignores_ticketmaster_domain()
    {
        var html = """
            <html><body>
              <a href="mailto:sales@partner-events.org">email us</a>
              contact spam@ticketmaster.com
            </body></html>
            """;

        var email = PublicEmailFinder.ExtractFirstPublicEmail(html);
        Assert.Equal("sales@partner-events.org", email);
    }

    [Fact]
    public void Returns_null_when_no_acceptable_email()
    {
        var html = "<html>no contacts here, only help@ticketmaster.com</html>";
        Assert.Null(PublicEmailFinder.ExtractFirstPublicEmail(html));
    }
}
