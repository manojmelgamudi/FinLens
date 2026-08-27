import { ProviderDetector } from "./ProviderDetector";
import { 
  PhonePeParser, 
  GooglePayParser, 
  PaytmParser, 
  GenericUpiParser, 
  GenericReceiptParser 
} from "./strategies/Parsers";
import { StatementParser } from "./strategies/StatementParser";
import { CategoryMapper } from "./CategoryMapper";
import { FieldExtractors } from "./FieldExtractors";

// Register all parsers
ProviderDetector.register(new PhonePeParser());
ProviderDetector.register(new GooglePayParser());
ProviderDetector.register(new PaytmParser());
ProviderDetector.register(new GenericUpiParser());
ProviderDetector.register(new StatementParser());
ProviderDetector.register(new GenericReceiptParser());

export { ProviderDetector, CategoryMapper, FieldExtractors };
