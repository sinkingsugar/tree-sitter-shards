module.exports = grammar({
  name: 'shards',

  extras: $ => [
    /\s/,
    $.comment,
  ],

  conflicts: $ => [
    [$.pipe_expression, $.assignment_expression],
    [$.function_call, $.shard_name],
    [$.table, $.block],
    [$.sequence, $.parameter_list],
    [$.shard_name, $.function_call],
    [$._item, $._expression],
    [$.named_parameter, $.shard_name],
  ],

  rules: {
    source_file: $ => repeat($._item),

    _item: $ => choice(
      $.wire_declaration,
      $.template_declaration,
      $.define_declaration,
      $.mesh_declaration,
      $.schedule_declaration,
      $.run_declaration,
      $.type_declaration,
      $.expression_statement,
      $.comment,
    ),

    // Comments
    comment: $ => token(seq(';', /.*/)),

    // Wire declarations: @wire(name { ... })
    wire_declaration: $ => seq(
      '@wire',
      '(',
      $.identifier,
      $.block,
      ')'
    ),

    // Template declarations: @template(name [params] { ... })
    template_declaration: $ => seq(
      '@template',
      '(',
      $.identifier,
      optional($.parameter_list),
      $.block,
      ')'
    ),

    // Define declarations: @define(name value)
    define_declaration: $ => seq(
      '@define',
      '(',
      $.identifier,
      $._expression,
      ')'
    ),

    // Mesh declarations: @mesh(name)
    mesh_declaration: $ => seq(
      '@mesh',
      '(',
      $.identifier,
      ')'
    ),

    // Schedule declarations: @schedule(mesh wire)
    schedule_declaration: $ => seq(
      '@schedule',
      '(',
      $.identifier,
      $.identifier,
      ')'
    ),

    // Run declarations: @run(mesh FPS: number)
    run_declaration: $ => seq(
      '@run',
      '(',
      $.identifier,
      optional(seq(
        $.named_parameter,
      )),
      ')'
    ),

    // Type declarations: @type({ ... })
    type_declaration: $ => seq(
      '@type',
      '(',
      $.type_definition,
      ')'
    ),

    // Expression statements
    expression_statement: $ => $._expression,

    _expression: $ => choice(
      $.pipe_expression,
      $.assignment_expression,
      $.function_call,
      $.shard_name,
      $.literal,
      $.identifier,
      $.parenthesized_expression,
      $.sub_block,
      $.type_declaration,
    ),

    // Pipe expressions - core of Shards data flow
    pipe_expression: $ => prec.left(1, seq(
      $._expression,
      '|',
      $._expression
    )),

    // Assignment expressions with all Shards operators
    assignment_expression: $ => choice(
      prec.right(2, seq($._expression, '=', $.identifier)),   // immutable: value = var
      prec.right(2, seq($._expression, '>=', $.identifier)),  // mutable: value >= var
      prec.right(2, seq($._expression, '>', $.identifier)),   // update: new-value > var
      prec.right(2, seq($._expression, '>>', $.identifier)),  // append: value >> seq-var
    ),

    // Function calls (Shards) - Capitalized names with arguments
    function_call: $ => prec(1, seq(
      $.shard_name,
      $.argument_list
    )),

    // Shard names - Capitalized names with optional namespace
    shard_name: $ => /[A-Z][a-zA-Z0-9]*(?:\.[A-Z][a-zA-Z0-9]*)*/,

    // Argument list with named and positional parameters
    argument_list: $ => seq(
      '(',
      optional(seq(
        $._argument,
        repeat(seq(optional(','), $._argument))
      )),
      ')'
    ),

    _argument: $ => choice(
      prec(2, $.named_parameter),
      $._expression
    ),

    // Named parameters - uppercase identifier with colon (atomic like Pest's $)
    named_parameter: $ => seq(
      field('name', $.param_name),
      field('value', $._expression)
    ),

    // Parameter names - atomic token including the colon
    param_name: $ => token(seq(
      /[A-Z][a-zA-Z0-9_.-]*/,
      ':',
      // Negative lookahead for :: (enum syntax)
      /(?!:)/
    )),

    // Parameter list for templates
    parameter_list: $ => seq(
      '[',
      optional(seq(
        $.identifier,
        repeat(seq(optional(','), $.identifier))
      )),
      ']'
    ),

    // Blocks for wires and templates
    block: $ => seq(
      '{',
      repeat($._item),
      '}'
    ),

    // Sub blocks for control flow - lower precedence than tables
    sub_block: $ => prec(-1, seq(
      '{',
      repeat($._expression),
      '}'
    )),

    // Parenthesized expressions for grouping
    parenthesized_expression: $ => seq(
      '(',
      $._expression,
      ')'
    ),

    // All literal types
    literal: $ => choice(
      $.string,
      $.float_vector,
      $.int_vector,
      $.number,
      $.hex_number,
      $.boolean,
      $.null,
      $.sequence,
      $.table,
    ),

    // String literals
    string: $ => /"(?:\\.|[^\\"])*"/,

    // Float vectors
    float_vector: $ => seq(
      /@f[234]/,
      '(',
      optional(seq(
        $.number,
        repeat(seq(/\s+/, $.number))
      )),
      ')'
    ),

    // Int vectors
    int_vector: $ => seq(
      /@i[234]/,
      '(',
      optional(seq(
        $.integer,
        repeat(seq(/\s+/, $.integer))
      )),
      ')'
    ),

    // Numbers - supporting both integers and floats
    number: $ => /\d*\.?\d+/,
    integer: $ => /\d+/,
    
    // Hex numbers - hexadecimal literals
    hex_number: $ => /0x[a-fA-F0-9]+/,

    // Booleans - true/false literals
    boolean: $ => choice('true', 'false'),

    // Null values - none/null literals
    null: $ => choice('none', 'null'),

    // Sequences - [item1 item2 ...]
    sequence: $ => seq(
      '[',
      optional(seq(
        $._expression,
        repeat(seq(/\s+/, $._expression))
      )),
      ']'
    ),

    // Tables - JSON-like {key: value, key2: value2} - MUST have key:value structure
    table: $ => prec(2, seq(
      '{',
      $.table_entry,
      repeat(seq(optional(','), $.table_entry)),
      '}'
    )),

    table_entry: $ => seq(
      choice($.identifier, $.string),
      ':',
      $._expression
    ),

    // Built-in decorators
    decorator: $ => /@[a-z][a-zA-Z0-9-]*/,

    // Type definitions for @type declarations
    type_definition: $ => seq(
      '{',
      optional(seq(
        $.type_field,
        repeat(seq(/\s+/, $.type_field))
      )),
      '}'
    ),

    type_field: $ => seq(
      $.identifier,
      ':',
      $.type_name
    ),

    // Type names used in type definitions
    type_name: $ => choice(
      'Type::String',
      'Type::Int',
      'Type::Float',
      'Type::Bool',
      'Type::Sequence',
      'Type::Table',
      'Type::None',
    ),

    // Identifiers - lowercase with hyphens, supporting namespaces
    identifier: $ => /[a-z][a-zA-Z0-9-]*(?:\/[a-zA-Z0-9-]+)*/,
  }
});