import axios from 'axios';
import chalk from 'chalk';
import { config } from '../core/config.js';

class WebAPIs {
  constructor() {
    this.weatherAPI = config.openweather;
    this.newsAPI = config.news;
    this.youtubeAPI = config.youtube;
  }

  async getWeather(location) {
    try {
      if (!this.weatherAPI.apiKey) {
        throw new Error('OpenWeather API key not configured');
      }

      console.log(chalk.blue(`🌤️ Fetching weather for: ${location}`));

      // Get current weather
      const currentResponse = await axios.get(
        `${this.weatherAPI.baseUrl}/weather`,
        {
          params: {
            q: location,
            appid: this.weatherAPI.apiKey,
            units: 'metric'
          }
        }
      );

      // Get forecast
      const forecastResponse = await axios.get(
        `${this.weatherAPI.baseUrl}/forecast`,
        {
          params: {
            q: location,
            appid: this.weatherAPI.apiKey,
            units: 'metric'
          }
        }
      );

      const current = currentResponse.data;
      const forecast = forecastResponse.data;

      const result = {
        location: {
          name: current.name,
          country: current.sys.country,
          coordinates: {
            lat: current.coord.lat,
            lon: current.coord.lon
          }
        },
        current: {
          temperature: current.main.temp,
          feelsLike: current.main.feels_like,
          humidity: current.main.humidity,
          pressure: current.main.pressure,
          description: current.weather[0].description,
          icon: current.weather[0].icon,
          windSpeed: current.wind.speed,
          windDirection: current.wind.deg,
          visibility: current.visibility,
          cloudiness: current.clouds.all,
          sunrise: new Date(current.sys.sunrise * 1000),
          sunset: new Date(current.sys.sunset * 1000)
        },
        forecast: forecast.list.slice(0, 8).map(item => ({
          time: new Date(item.dt * 1000),
          temperature: item.main.temp,
          description: item.weather[0].description,
          icon: item.weather[0].icon,
          precipitation: item.rain ? item.rain['3h'] : 0
        }))
      };

      console.log(chalk.green(`✅ Weather data retrieved for ${result.location.name}`));
      return { success: true, data: result };
    } catch (error) {
      console.error(chalk.red(`❌ Weather API error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async getNews(category = 'general', country = 'us', query = null) {
    try {
      if (!this.newsAPI.apiKey) {
        throw new Error('News API key not configured');
      }

      console.log(chalk.blue(`📰 Fetching news: ${query || `${category} news from ${country}`}`));

      let endpoint = 'top-headlines';
      let params = {
        apiKey: this.newsAPI.apiKey,
        pageSize: 10
      };

      if (query) {
        endpoint = 'everything';
        params.q = query;
        params.sortBy = 'publishedAt';
        params.language = 'en';
      } else {
        params.category = category;
        params.country = country;
      }

      const response = await axios.get(`${this.newsAPI.baseUrl}/${endpoint}`, { params });

      const articles = response.data.articles.map(article => ({
        title: article.title,
        description: article.description,
        url: article.url,
        source: article.source.name,
        author: article.author,
        publishedAt: new Date(article.publishedAt),
        urlToImage: article.urlToImage
      }));

      console.log(chalk.green(`✅ Retrieved ${articles.length} news articles`));
      return { success: true, articles, totalResults: response.data.totalResults };
    } catch (error) {
      console.error(chalk.red(`❌ News API error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async searchWikipedia(query, limit = 5) {
    try {
      console.log(chalk.blue(`📚 Searching Wikipedia: ${query}`));

      // Search for articles
      const searchResponse = await axios.get('https://en.wikipedia.org/w/api.php', {
        params: {
          action: 'query',
          list: 'search',
          srsearch: query,
          format: 'json',
          srlimit: limit,
          origin: '*'
        }
      });

      const searchResults = searchResponse.data.query.search;

      if (searchResults.length === 0) {
        return { success: true, results: [], message: 'No results found' };
      }

      // Get page content for the first result
      const firstResult = searchResults[0];
      const contentResponse = await axios.get('https://en.wikipedia.org/w/api.php', {
        params: {
          action: 'query',
          format: 'json',
          titles: firstResult.title,
          prop: 'extracts',
          exintro: true,
          explaintext: true,
          exsectionformat: 'plain',
          origin: '*'
        }
      });

      const pages = contentResponse.data.query.pages;
      const pageId = Object.keys(pages)[0];
      const mainContent = pages[pageId]?.extract || 'No content available';

      const results = searchResults.map(result => ({
        title: result.title,
        snippet: result.snippet.replace(/<[^>]*>/g, ''), // Remove HTML tags
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(result.title)}`,
        wordCount: result.wordcount,
        size: result.size
      }));

      // Add detailed content to the first result
      if (results.length > 0) {
        results[0].content = mainContent;
      }

      console.log(chalk.green(`✅ Found ${results.length} Wikipedia results`));
      return { success: true, results, query };
    } catch (error) {
      console.error(chalk.red(`❌ Wikipedia search error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async searchYouTube(query, maxResults = 10) {
    try {
      if (!this.youtubeAPI.apiKey) {
        throw new Error('YouTube API key not configured');
      }

      console.log(chalk.blue(`🎥 Searching YouTube: ${query}`));

      const response = await axios.get(`${this.youtubeAPI.baseUrl}/search`, {
        params: {
          part: 'snippet',
          q: query,
          type: 'video',
          maxResults: maxResults,
          key: this.youtubeAPI.apiKey
        }
      });

      const videos = response.data.items.map(item => ({
        id: item.id.videoId,
        title: item.snippet.title,
        description: item.snippet.description,
        channelTitle: item.snippet.channelTitle,
        publishedAt: new Date(item.snippet.publishedAt),
        thumbnail: item.snippet.thumbnails.medium.url,
        url: `https://www.youtube.com/watch?v=${item.id.videoId}`
      }));

      console.log(chalk.green(`✅ Found ${videos.length} YouTube videos`));
      return { success: true, videos, query };
    } catch (error) {
      console.error(chalk.red(`❌ YouTube search error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async getRandomFact() {
    try {
      console.log(chalk.blue('🎲 Fetching random fact...'));

      const response = await axios.get('https://uselessfacts.jsph.pl/random.json?language=en');
      const fact = response.data.text;

      console.log(chalk.green('✅ Random fact retrieved'));
      return { success: true, fact };
    } catch (error) {
      console.error(chalk.red(`❌ Random fact error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async getCryptoPrices(symbols = ['bitcoin', 'ethereum']) {
    try {
      console.log(chalk.blue(`💰 Fetching crypto prices: ${symbols.join(', ')}`));

      const symbolsString = symbols.join(',');
      const response = await axios.get('https://api.coingecko.com/api/v3/simple/price', {
        params: {
          ids: symbolsString,
          vs_currencies: 'usd',
          include_24hr_change: true,
          include_market_cap: true
        }
      });

      const prices = Object.entries(response.data).map(([symbol, data]) => ({
        symbol: symbol,
        price: data.usd,
        change24h: data.usd_24h_change,
        marketCap: data.usd_market_cap
      }));

      console.log(chalk.green(`✅ Retrieved ${prices.length} crypto prices`));
      return { success: true, prices };
    } catch (error) {
      console.error(chalk.red(`❌ Crypto price error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  async translateText(text, targetLang = 'en', sourceLang = 'auto') {
    try {
      console.log(chalk.blue(`🌐 Translating text to ${targetLang}`));

      // Using a free translation API (MyMemory)
      const response = await axios.get('https://api.mymemory.translated.net/get', {
        params: {
          q: text,
          langpair: `${sourceLang}|${targetLang}`,
          de: 'jarvis-x@ai.assistant'
        }
      });

      const translation = response.data.responseData.translatedText;
      const match = response.data.responseData.match;

      console.log(chalk.green('✅ Text translated'));
      return { 
        success: true, 
        original: text,
        translated: translation,
        sourceLang: sourceLang === 'auto' ? 'detected' : sourceLang,
        targetLang: targetLang,
        confidence: match
      };
    } catch (error) {
      console.error(chalk.red(`❌ Translation error: ${error.message}`));
      return { success: false, error: error.message };
    }
  }

  formatWeatherResponse(weatherData) {
    if (!weatherData.success) return weatherData.error;

    const { current, location, forecast } = weatherData.data;
    
    return `🌤️ **Weather for ${location.name}, ${location.country}**

**Current Conditions:**
🌡️ Temperature: ${current.temperature}°C (feels like ${current.feelsLike}°C)
📝 Description: ${current.description}
💧 Humidity: ${current.humidity}%
🌬️ Wind: ${current.windSpeed} m/s
🌅 Sunrise: ${current.sunrise.toLocaleTimeString()}
🌇 Sunset: ${current.sunset.toLocaleTimeString()}

**3-Hour Forecast:**
${forecast.slice(0, 4).map(f => 
  `${f.time.toLocaleTimeString()}: ${f.temperature}°C, ${f.description}`
).join('\n')}`;
  }
}

export default WebAPIs;
